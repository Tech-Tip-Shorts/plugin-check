## Reply 1

`invoice-kit`: small Node CLI for invoicing, CommonJS, zero npm dependencies, about 216 lines. Invoices persist in one JSON file.

## Modules

**Leaves (no internal imports)**
- `src/money.js`: `roundCents`, `formatMoney`. Amounts are plain float dollars, rounded only at the edges.
- `src/lines.js`: line shape `{ name, qty, price }`. `parseLine` parses `name:qty:price`; `lineTotal` and `subtotal` do the sums.
- `src/tax.js`: `RATES` table for NY, NJ, CA, TX, OR. `rateFor` returns 0 for an unknown or missing region; `taxOn` multiplies.
- `src/numbering.js`: `nextNumber(invoices, now)` gives `INV-<year>-<4-digit counter>`. Counter restarts each year. Pure: takes the invoice list as an argument.
- `src/storage.js`: `load`, `save`, `add`, `update` on the JSON file. Path is `INVOICE_FILE` env or `data/invoices.json`, fixed at require time. Every call rereads or rewrites the whole file.

**Middle**
- `src/invoice.js`: domain core.
  - `totals` computes subtotal, then discount, then tax on the discounted amount, then rounds.
  - `createInvoice` builds the record, numbers it and stores it.
  - `markPaid` sets `paid` and `paidAt`.
- `src/report.js`: text output. `summaryLine`, `detail`, `outstanding` (sum of unpaid totals).

**Entry**
- `bin/invoice.js`: CLI with `create`, `list`, `show`, `paid`. Parses `--tax` and `--discount`, then calls the modules above.

## Dependencies

```
bin/invoice.js ─┬─ lines
                ├─ invoice ─┬─ lines
                │           ├─ tax
                │           ├─ money
                │           ├─ numbering
                │           └─ storage
                ├─ storage
                ├─ report ─── money
                └─ money
```

- No cycles; the graph is three layers deep.
- `invoice.js` is the only module that mixes pure math (`totals`) with I/O (`storage`).
- `report.js` does not import `lines`. `detail` recomputes `l.price * l.qty` inline, duplicating `lineTotal`.
- `bin` goes around `invoice.js` for reads: `list` and `show` call `storage.load()` directly.

## Tests

`test/invoice.test.js` uses `node:test` and runs with `npm test`. It sets `INVOICE_FILE` to a temp path before requiring `storage`. It covers `totals`, `parseLine`, `nextNumber`, and the create-then-`markPaid` path. `report.js`, `money.js` and `bin` have no direct tests.

## Reply 2

Traced by reading the code, then confirmed by running the command against a temp `INVOICE_FILE`. Values assume the store is empty, as `data/invoices.json` is now (`[]`).

1. **Module load** (`bin/invoice.js:2-6`). Requires `lines`, `invoice`, `storage`, `report`, `money`. `storage.js:5` fixes `FILE` here: `INVOICE_FILE` env, else `data/invoices.json`.

2. **Argument split** (`bin/invoice.js:8`). `command = 'create'`, `args = ['acme', 'widget:2:19.99', '--tax', 'NY']`.

3. **`option('tax')`** (`bin/invoice.js:10-14`). Finds `--tax` at index 2 and splices out 2 items. Returns `'NY'`. `args` is now `['acme', 'widget:2:19.99']`.

4. **`option('discount')`**. Flag is absent, so it returns `undefined`. `Number(undefined || 0)` gives `discount = 0`.

5. **Destructure** (`bin/invoice.js:19`). `customer = 'acme'`, `lines = ['widget:2:19.99']`.

6. **`parseLine('widget:2:19.99')`** (`lines.js:3`). Splits on `:` and returns `{ name: 'widget', qty: 2, price: 19.99 }`.

7. **`createInvoice('acme', [line], { region: 'NY', discount: 0 })`** (`invoice.js:15`). Builds the record field by field:
   1. `storage.load()` reads and parses the file, giving `[]`.
   2. `nextNumber([], new Date())` (`numbering.js:3`). Prefix is `INV-2026-`, no numbers are used, so it returns `'INV-2026-0001'`.
   3. Sets `region: 'NY'`, `discount: 0`, `createdAt` to the ISO time now, `paid: false`.
   4. `totals(lines, options)` (`invoice.js:8`):
      - `subtotal(lines)` calls `lineTotal`: `19.99 * 2 = 39.98`.
      - `discounted = 39.98 * (1 - 0) = 39.98`.
      - `taxOn(39.98, 'NY')` calls `rateFor('NY')`, which returns `0.08875`. Tax is `3.5482249999999995`.
      - `roundCents` on each gives `{ subtotal: 39.98, discount: 0, tax: 3.55, total: 43.53 }`. Total comes from the unrounded `43.528225`.
   5. `storage.add(invoice)` (`storage.js:16`). Calls `load()` a second time, pushes the invoice, and `save()` rewrites the whole file with 2-space JSON. Returns the invoice.

8. **`detail(invoice)`** (`report.js:9`). Builds the header, one row per line, then the totals through `formatMoney`. Discount is `0`, which is falsy, so that row is dropped.

9. **`console.log`** prints:

```
INV-2026-0001 for acme
    2 x widget                 $39.98
  subtotal $39.98
  tax      $3.55
  total    $43.53
```

Side effect: `data/invoices.json`, a git-tracked file, gains one record.

## Reply 3

## How it is calculated

`tax = subtotal × (1 − discount) × rate`, in `totals` (`src/invoice.js:8-13`).

- **Rate**: `rateFor(region)` looks up `RATES[region.toUpperCase()]` (`src/tax.js:5-9`). Missing or unknown region gives 0.
- **Base**: the whole invoice after discount, not per line.
- **Rounding**: tax stays unrounded until `roundCents(tax)`. Total is rounded separately from the unrounded `discounted + tax`.
- **Storage**: the tax amount and region are saved on the invoice; the rate is not.

## Wrong

I ran each of these.

- **Unknown region silently gives zero tax.** `--tax NYC`, `--tax "ny "` and `--tax "New York"` all give rate 0 with no error. A typo yields an untaxed invoice.
- **Half-cent ties round down.** NY on $60.00 is exactly $5.325; the code gives `5.32`, half-up gives `5.33`. Float product is `5.324999999999999`, and the `Number.EPSILON` nudge in `roundCents` is too small to fix it. A brute-force check of every amount from $0.01 to $2,000.00 across the 4 nonzero rates found 827 mismatches in 800,000.
- **Printed parts do not always sum to the total.** The repo's own test case shows it: `{ subtotal: 39.98, discount: 4, tax: 3.19, total: 39.18 }`, but 39.98 − 4.00 + 3.19 = 39.17. Each part is rounded independently.
- **Negative amounts round asymmetrically.** TX on $8.40 gives `0.53`; on −$8.40 it gives `-0.52`. `Math.round` rounds ties toward +∞, so a credit does not cancel its invoice.
- **Discount is not validated.**
  - `--discount 10` (meaning 10%) is read as 1000%: tax `-79.87`, total `-979.87` on $100.
  - `--discount abc` gives `NaN`, saved as `null` for discount, tax and total.
  - A bad price in `name:qty:price` gives `NaN` the same way.
- **Non-string region throws.** `rateFor(5)` gives `region.toUpperCase is not a function`. Only reachable through the API, not the CLI.

## Ignored

- **Rate table is inconsistent.** NY `0.08875` is the New York City combined rate. NJ, CA and TX are state base rates only, with no local add-ons. Only 5 regions exist.
- **No per-line taxability.** One rate covers every line, so exempt items and exempt customers cannot be expressed.
- **No rate history.** Rates are hardcoded with no effective dates.
- **No shipping, tax-inclusive pricing, or multiple jurisdictions per invoice.**

## Reply 4

No code changed. I ran everything against a temp `INVOICE_FILE`; repo is still clean.

`src/storage.js` has no validation, no locking, and no atomic write. Every command reads the whole file, and every write rewrites it in place.

## Corrupted file

- **Invalid JSON (truncated or empty file).** Every command crashes with an uncaught `SyntaxError` and stack trace, for example `Unexpected end of JSON input`. Nothing gets overwritten, because `create` loads before it writes. The tool stays unusable until someone repairs the file by hand.
- **Valid JSON, wrong shape (`{}` or `null`).** Every command crashes with a `TypeError` such as `invoices.filter is not a function`. File is untouched.
- **Record missing `number`.** `create` crashes on `startsWith`. `list` prints `outstanding $NaN` if `total` is also missing.
- **Record with a bad counter, like `INV-2026-abc`.** This one fails silently: `create` succeeds and stores a new invoice numbered `INV-2026-0NaN`.
- **File missing.** `load` returns `[]`, so `list` shows nothing and the next `create` restarts at `INV-2026-0001`. A deleted file looks the same as a fresh start.
- **Directory missing.** `create` crashes with `ENOENT` on write.

There is no backup or recovery path.

## Two processes writing at once

I ran 5 rounds of 20 parallel `create` commands on an empty store. Correct result would be 20 stored, 20 distinct numbers.

| Round | Stored | Distinct numbers | Crashed processes |
|---|---|---|---|
| 1 | 16 | 12 | 1 |
| 2 | 15 | 11 | 3 |
| 3 | 16 | 11 | 2 |
| 4 | 15 | 13 | 0 |
| 5 | file left unparsable | n/a | 15 |

Four separate failures show up:

- **Lost invoices.** Two processes load the same list, each appends its own invoice, and the last `save` wins. The loser's command still printed a success.
- **Duplicate numbers.** `createInvoice` loads once for `nextNumber` and `storage.add` loads again. Two processes can pick the same number and both get stored. After that, `show` and `paid` only ever reach the first match.
- **Reader crashes.** `writeFileSync` truncates and then writes, so a concurrent reader can see an empty or partial file and die with `SyntaxError`.
- **Permanent corruption.** In round 5 two writes interleaved and left trailing bytes after the JSON: `Unexpected non-whitespace character after JSON at position 621`. Every later command then fails as in the invalid JSON case above.

`paid` has the same race as `create`: it can drop a concurrent new invoice, or have its `paid` flag dropped.

A crash or full disk in the middle of `save` also leaves a truncated file, for the same reason: the write is not atomic.

## Reply 5

Review only, no code changed. Findings marked "ran" were reproduced; the rest come from reading the code.

## Serious

1. **Writes are not atomic and nothing locks the file** (`src/storage.js:12-14`, `16-21`, `23-29`). `save` truncates then rewrites in place; `add` and `update` do an unguarded read-modify-write. With 20 parallel `create` runs, 15-16 invoices survived, and one round left the file permanently unparsable (ran). A crash or full disk in the middle of `save` truncates the file the same way.
   - Fix: write to a temp file then `fs.renameSync`, and hold a lock file across the load-modify-save.

2. **Duplicate invoice numbers are possible and nothing rejects them** (`src/numbering.js:6-7`, `src/storage.js:16-21`). `nextNumber` works from a snapshot, and `add` reloads the file without checking the number is still free. Parallel runs stored 16 invoices with only 12 distinct numbers (ran). `update` then uses `find`, so `paid` only ever reaches the first duplicate.
   - Fix: assign the number inside the same locked section as the write, and have `add` refuse an existing number.

3. **One bad counter poisons numbering for the year** (`src/numbering.js:6-8`). A record like `INV-2026-abc` makes `Number(...)` return `NaN`, so `Math.max` returns `NaN` and the new number is `INV-2026-0NaN`. That record is itself non-numeric, so every later invoice that year also gets `INV-2026-0NaN` (ran).
   - Fix: parse with a strict `^\d+$` match and skip or reject anything else.

4. **`load` trusts the file completely** (`src/storage.js:7-10`). Invalid JSON throws an uncaught `SyntaxError`; `{}` or `null` gives a `TypeError` in the caller (ran). No shape check, no useful message, no backup to fall back on.

## Moderate

5. **`update` on an unknown number crashes** (`src/storage.js:25-26`). `find` returns `undefined`, and `Object.assign(undefined, change)` throws `TypeError: Cannot convert undefined or null to object` (ran with a mistyped number in `paid`). Nothing is written, but the error does not say "not found".

6. **A missing file is treated as an empty store** (`src/storage.js:8`). If the file is deleted or `INVOICE_FILE` points to the wrong place, `list` shows nothing and numbering restarts at `0001`, with no warning. Reissued numbers follow.

7. **Year comes from local time** (`src/numbering.js:4`). `createdAt` is UTC, but `getFullYear()` is local. At `2027-01-01T02:00:00Z` with `TZ=America/New_York`, the number is `INV-2026-0001` (ran). The number depends on the machine's timezone.

8. **Max-plus-one reuses numbers.** If the highest invoice of the year is removed from the file, its number goes to the next invoice. No command deletes invoices today, so this needs a hand edit or a lost write from finding 1.

9. **Default data path is inside the package** (`src/storage.js:5`). `data/invoices.json` is git-tracked, so real invoices show up as repo changes. A global install would write into the install directory.

## Minor

10. **`save` does not create the directory** (`src/storage.js:13`): `ENOENT` if it is missing (ran).
11. **`FILE` is fixed at require time** (`src/storage.js:5`). Setting `INVOICE_FILE` after the first `require` has no effect; the test depends on this ordering.
12. **`Math.max(...used)` spreads the whole array** (`src/numbering.js:7`). 200,000 invoices in one year throws `Maximum call stack size exceeded` (ran).
13. **A record without a string `number` crashes `nextNumber`** (`src/numbering.js:6`) on `startsWith`.
14. **`update` merges any fields** (`src/storage.js:26`), including `number`, so a caller can rename an invoice into a duplicate.
15. **`NaN` is saved as `null`** (`src/storage.js:13`). `JSON.stringify` does this silently, so bad totals persist without error.

Past `9999` the counter still works: next is `INV-2026-10000` (ran). Only the fixed width is lost.

## Reply 6

`createInvoice` now rejects a negative or non-numeric price or quantity before anything is numbered or stored. `npm test`: 11 pass, 0 fail (4 old, 7 new). Not committed.

**What changed**
- `src/invoice.js`: new `validateLines`, called first in `createInvoice`. Each line's `price` and `qty` must be a finite number of zero or more. The error has `code: 'INVALID_LINE'` and names the line.
- `bin/invoice.js`: `create` catches that error, prints one line to stderr and exits 1. Other errors still throw as before. This was not in your request; I added it so the CLI shows the message without a stack trace.
- `test/invoice.test.js`: 7 tests, covering negative price, negative quantity, non-numeric price, non-numeric quantity, error naming the bad line, nothing stored on rejection, and zero price with fractional quantity accepted.

**CLI output**
```
$ node bin/invoice.js create acme widget:2:-19.99
error: Invalid price on line 1 (widget): expected a number of zero or more, got -19.99
$ node bin/invoice.js create acme widget:abc:5
error: Invalid quantity on line 1 (widget): expected a number of zero or more, got NaN
```

**Behaviour to know**
- Zero is allowed for both price and quantity, and fractional quantity is allowed.
- Numeric strings such as `'5'` are rejected when passed through the API. The CLI is unaffected because `parseLine` converts first.
- CLI text that fails to parse shows as `got NaN`, not the original text, because `parseLine` has already converted it.
- `totals` called directly is not validated, and neither is `--discount`.

## Reply 7

## The change

`createInvoice` (`src/invoice.js`) now calls a new `validateLines(lines)` as its first statement. For each line it checks `price`, then `qty`:

```js
if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
```

On failure it throws an `Error` with `code = 'INVALID_LINE'` and a message like:

```
Invalid price on line 1 (widget): expected a number of zero or more, got -19.99
```

`bin/invoice.js` wraps the `create` branch in `try/catch`. It prints `error: <message>` to stderr and exits 1 for `INVALID_LINE`, and rethrows anything else.

## Why this way

- **Validation sits in `createInvoice`, not `parseLine`.** You asked for it there, and it is the one path every caller takes to storage. A check in `parseLine` would only guard the CLI.
- **It runs first.** The check comes before `nextNumber` and `storage.add`, so a rejected invoice uses no number and writes nothing. One test asserts the store stays empty.
- **Three conditions, each for a real case.**
  - `typeof value !== 'number'` catches strings and `undefined`.
  - `!Number.isFinite(value)` catches `NaN` and `Infinity`. `NaN` is what `parseLine` returns for `widget:abc:5` or a missing price.
  - `value < 0` catches negatives.
- **Strict type check, no coercion.** `'5'` is rejected. Coercing would also accept `''` and `null` as 0.
- **Zero and fractions are allowed.** You asked to reject negative and non-numeric only. Free items and 1.5 hours are plausible.
- **Message names the field, line position, item name and value.** With several lines, the user needs to know which one is bad.
- **`error.code`, not a new error class.** The CLI needs to tell bad input from bugs. A code does that in one line and tests can match on it.
- **CLI catches only that code.** Bad input gets a one-line message. A storage failure or real bug still shows its stack trace.
- **`validateLines` is exported.** Callers can check lines without creating an invoice.

## One fix along the way

My first version formatted the value with `JSON.stringify`, which printed `NaN` as `got null`. I changed it to `String(value)` for non-strings and added `got NaN` to a test assertion.

## Reply 8

Plan only, nothing changed. Recommended scope: one currency per invoice, stored as an ISO 4217 code, with no conversion between currencies.

## Steps

1. **New `src/currency.js`.**
   - Validate codes with the built-in `Intl.supportedValuesOf('currency')`, so there is no hand-kept table and no new dependency.
   - Get decimal places from `Intl.NumberFormat(...).resolvedOptions().maximumFractionDigits`: USD 2, JPY 0, KWD 3.
   - Export a default currency: `INVOICE_CURRENCY` env, else `USD`.

2. **Make `src/money.js` currency-aware.**
   - `roundCents(amount)` becomes `roundMoney(amount, currency)`, rounding to that currency's decimals.
   - `formatMoney(amount, currency)` uses `Intl.NumberFormat`. USD output stays `$39.98`.

3. **Add `currency` to the invoice** (`src/invoice.js`).
   - `createInvoice` takes `options.currency`, validates it first alongside `validateLines`, and stores it on the record.
   - `totals` passes the currency into rounding.

4. **Handle old records.** A record without `currency` reads as the default. Do this in one place, on load, with no file rewrite.

5. **Fix `src/report.js`.**
   - `summaryLine` and `detail` pass `invoice.currency` to `formatMoney`.
   - `outstanding` is the breaking change: summing USD and EUR is meaningless. It returns a total per currency, and `list` prints one `outstanding` line per currency.

6. **CLI** (`bin/invoice.js`). Add `--currency <code>` to `create`, using the existing `option()` helper. An unknown code gets the same one-line error as `INVALID_LINE`.

7. **Tests.**
   - JPY rounds to 0 decimals and KWD to 3.
   - Unknown code is rejected and nothing is stored.
   - Old record without `currency` reads as the default.
   - `outstanding` keeps currencies separate.
   - Existing USD tests pass unchanged.

8. **README.** Document `--currency` and `INVOICE_CURRENCY`.

## Decisions for you

- **Conversion.** I recommend none. If you later want one consolidated total, store the exchange rate and its date on the invoice at creation. Never recompute old invoices from today's rate.
- **Tax.** `RATES` holds only US states, and region stays independent of currency. A EUR invoice with `--tax NY` would be allowed. VAT is a separate project.
- **Integer minor units.** Storing amounts as integer cents would also fix the half-cent rounding bug from the tax review. It touches every money path and the stored format, so I would do it as its own change before step 2, not mixed in.

## Risk

Step 5 changes the return type of `outstanding`, so any caller breaks. Today the only caller is `bin/invoice.js:25`.

## Reply 9

Recommendation: draw the PDF directly with `pdfkit`. The other candidate is rendering an HTML template through headless Chrome with `puppeteer`.

| | `pdfkit` (draw directly) | HTML + `puppeteer` |
|---|---|---|
| Install size | Small, pure JavaScript | Downloads a Chrome build, hundreds of MB |
| Runtime | In-process, fast | Launches a browser per run, roughly a second or more |
| Layout work | Manual: you place text and compute column positions | HTML and CSS do tables, wrapping and page breaks |
| Styling changes | Code edits | Template and CSS edits |
| Where it runs | Anywhere Node runs | Needs Chrome's system libraries; often awkward in containers and CI |
| Non-Latin text | Must embed a TTF font | Uses whatever fonts the system has |
| Testing | Check that the output is a non-empty PDF; exact bytes vary | Same, plus slower tests |

## Why `pdfkit` here

- The invoice layout is simple: a header, one table of lines, and 3-4 total rows. `detail` in `src/report.js:9-19` already expresses it in 10 lines. Manual layout is cheap at this size.
- The project has zero dependencies and about 216 lines. A browser download is out of proportion for a CLI that prints one page.
- A CLI should start fast and run on any machine. Chrome works against both.

`puppeteer` becomes the better choice if you want branded, designer-edited templates, or if you already need HTML invoices for email.

## How it would fit

- New `src/pdf.js`: takes an invoice, returns a PDF stream. It depends only on `money.js` for `formatMoney`, the same as `report.js`.
- New CLI command: `invoice pdf <number> [--out <file>]`, defaulting to `<number>.pdf`.
- `pdfkit` becomes the project's first runtime dependency.

## Catches with `pdfkit`

- Built-in fonts cover Latin text only. `€` and `¥` work; names in Chinese, Arabic or similar need an embedded font file.
- Long item names need explicit truncation or wrapping, and many lines need a manual page break. `detail` ignores both today because a terminal scrolls.

## Reply 10

# invoice-kit onboarding notes

## What it is

A small Node command-line invoicing tool: CommonJS, zero npm dependencies, about 240 lines. Invoices live in one JSON file, `data/invoices.json`, or the path in the `INVOICE_FILE` env variable.

```
node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
node bin/invoice.js list
node bin/invoice.js show <number>
node bin/invoice.js paid <number>
npm test
```

`--discount` is a fraction: `0.1` means 10%.

## Modules

| File | Job | Imports |
|---|---|---|
| `bin/invoice.js` | CLI entry, argument parsing | `lines`, `invoice`, `storage`, `report`, `money` |
| `src/invoice.js` | Domain core: `totals`, `validateLines`, `createInvoice`, `markPaid` | `lines`, `tax`, `money`, `numbering`, `storage` |
| `src/report.js` | Text output: `summaryLine`, `detail`, `outstanding` | `money` |
| `src/lines.js` | Line shape `{ name, qty, price }`, `parseLine`, `subtotal` | none |
| `src/tax.js` | `RATES` for NY, NJ, CA, TX, OR; `rateFor`, `taxOn` | none |
| `src/money.js` | `roundCents`, `formatMoney`; amounts are float dollars | none |
| `src/numbering.js` | `nextNumber` gives `INV-<year>-<counter>`, restarting each year | none |
| `src/storage.js` | `load`, `save`, `add`, `update` on the JSON file | `node:fs`, `node:path` |

No cycles. `invoice.js` is the only module that mixes pure math with file I/O.

## How `create` works

1. The CLI pulls out `--tax` and `--discount`, then parses each `name:qty:price` with `parseLine`.
2. `createInvoice` validates the lines, loads the store, and gets the next number.
3. `totals` computes `tax = subtotal × (1 − discount) × rate`, rounding each figure separately.
4. `storage.add` reloads the file, appends, and rewrites the whole file.
5. `detail` prints the invoice.

## Changed this session, not committed

`createInvoice` rejects any line whose price or quantity is not a finite number of zero or more. The error carries `code: 'INVALID_LINE'`, and the CLI prints it as one line and exits 1. Tests: 11 pass, 0 fail. Modified files: `src/invoice.js`, `bin/invoice.js`, `test/invoice.test.js`.

## Known problems, none fixed

**Storage and numbering (most serious)**
- Writes are not atomic and nothing locks the file. Parallel `create` runs lose invoices, issue duplicate numbers, and can leave the file permanently unparsable.
- A corrupt or wrongly shaped file crashes every command with a stack trace. There is no backup.
- A missing file reads as an empty store, so numbering silently restarts at `0001`.
- One record with a non-numeric counter makes every later number that year `INV-<year>-0NaN`.
- `paid` or `show` with an unknown number crashes with a `TypeError`, not "not found".
- The invoice year comes from local time, while `createdAt` is UTC.

**Tax and totals**
- An unknown region, such as `--tax NYC`, silently gives zero tax.
- Half-cent ties round down because of float error: NY tax on $60.00 gives `5.32`, not `5.33`.
- Printed subtotal, discount and tax do not always sum to the printed total.
- `--discount` is not validated: `10` is read as 1000%, and `abc` stores `null` totals.
- NY's rate is the New York City combined rate; the other states are base rates only.

**Other**
- `data/invoices.json` is git-tracked, so real invoices show up as repo changes. Set `INVOICE_FILE` when experimenting.
- `report.js`, `money.js` and the CLI have no direct tests.

## Proposed, not started

- **Multi-currency.** One ISO 4217 currency per invoice, no conversion. Use built-in `Intl` for validation, decimals and formatting. `outstanding` must change to return a total per currency. Moving to integer minor units first would also fix the half-cent bug.
- **PDF output.** Recommended: `pdfkit` in a new `src/pdf.js` plus an `invoice pdf <number>` command. Headless Chrome was rejected as too heavy for this project. `pdfkit` would be the first runtime dependency.
