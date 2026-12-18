## Reply 1

`invoice-kit`: a small Node CLI for invoices, CommonJS, no npm dependencies, 216 lines total.

## Modules

| Module | Does | Requires |
|---|---|---|
| `bin/invoice.js` | CLI entry. Parses `create`, `list`, `show`, `paid` and the `--tax`, `--discount` options, then prints results. | `lines`, `invoice`, `storage`, `report`, `money` |
| `src/invoice.js` | Core logic. `totals` computes subtotal, discount, tax and total. `createInvoice` builds and stores a record. `markPaid` sets `paid` and `paidAt`. | `lines`, `tax`, `money`, `numbering`, `storage` |
| `src/report.js` | Text output: `summaryLine`, `detail`, and `outstanding` (sum of unpaid totals). | `money` |
| `src/storage.js` | JSON file persistence: `load`, `save`, `add`, `update`. | `node:fs`, `node:path` |
| `src/lines.js` | Line items `{ name, qty, price }`: `parseLine` reads `name:qty:price`, plus `lineTotal` and `subtotal`. | none |
| `src/tax.js` | `RATES` table for NY, NJ, CA, TX, OR. `rateFor` and `taxOn` return 0 for an unknown or missing region. | none |
| `src/money.js` | `roundCents` and `formatMoney`. Amounts are plain dollar floats. | none |
| `src/numbering.js` | `nextNumber` gives `INV-<year>-<4-digit counter>`; the counter restarts each year. | none |
| `test/invoice.test.js` | 4 `node:test` cases: totals, line parsing, numbering, store and mark paid. | `invoice`, `lines`, `numbering`, `storage` |

## Layers

1. **Leaves:** `lines`, `tax`, `money`, `numbering` and `storage` require no other project module. The first four are pure; `storage` is the only module that does file I/O.
2. **Middle:** `invoice` ties all five leaves together. `report` needs only `money`.
3. **Top:** `bin/invoice.js` calls `invoice` for writes, and `storage` plus `report` for reads.

There are no cycles.

## Flow of `create`

1. `bin/invoice.js` strips the options and maps the remaining arguments through `parseLine`.
2. `createInvoice` calls `storage.load()` and passes the list to `nextNumber`.
3. `totals` applies the discount to the subtotal, taxes the discounted amount, then rounds each field.
4. `storage.add` reloads the file, appends the invoice and rewrites the whole file.
5. `detail` formats the invoice for printing.

## Coupling to know

- `storage.FILE` is resolved when the module is first required, from `INVOICE_FILE` or else `data/invoices.json`. The test sets `INVOICE_FILE` before its `require` calls for this reason.
- `numbering` does not read storage itself: `invoice` passes the invoice list in.
- Totals are computed once at creation and stored on the record. `report` reads the stored fields, but recomputes each line total inline instead of using `lineTotal`.

The caveman statusline badge is not configured. Do you want me to add it to `/home/node/.claude/settings.json`?

## Reply 2

The command prints the block below and appends one record to `data/invoices.json`. I ran it against a temp file through `INVOICE_FILE`, so the real data file is untouched.

```
INV-2026-0001 for acme
    2 x widget                 $39.98
  subtotal $39.98
  tax      $3.55
  total    $43.53
```

## Startup

1. Node loads `bin/invoice.js`, which requires `lines`, `invoice`, `storage`, `report` and `money`.
2. Loading `storage` fixes `FILE` to `data/invoices.json`, because `INVOICE_FILE` is unset.
3. `bin/invoice.js:8` splits the arguments: `command = 'create'`, `args = ['acme', 'widget:2:19.99', '--tax', 'NY']`.

## Argument parsing (`bin/invoice.js:16-19`)

4. `option('tax')` finds `--tax` at index 2 and splices out two items. It returns `'NY'` and leaves `args = ['acme', 'widget:2:19.99']`.
5. `option('discount')` finds nothing and returns `undefined`, so `discount = Number(undefined || 0) = 0`.
6. Destructuring gives `customer = 'acme'` and `lines = ['widget:2:19.99']`.
7. `parseLine('widget:2:19.99')` splits on `:` and returns `{ name: 'widget', qty: 2, price: 19.99 }`.

## `createInvoice('acme', [line], { region: 'NY', discount: 0 })` (`src/invoice.js:15`)

The object literal evaluates its fields top to bottom:

8. `storage.load()` reads and parses the file, returning `[]`.
9. `nextNumber([])` builds the prefix `INV-2026-`, finds no used numbers, and returns `INV-2026-0001`.
10. `region = 'NY'`, `discount = 0`, `createdAt` = current ISO timestamp, `paid = false`.
11. `totals(lines, options)` runs:
    - `subtotal(lines)` calls `lineTotal`, which gives `19.99 * 2 = 39.98`.
    - `discounted = 39.98 * (1 - 0) = 39.98`.
    - `taxOn(39.98, 'NY')` calls `rateFor('NY')`, which returns `0.08875`. Tax is `3.548225`.
    - `roundCents` runs four times: subtotal `39.98`, discount `0`, tax `3.55`, total `43.53`.
12. The spread of `totals` writes `subtotal`, `tax` and `total` onto the invoice. It also overwrites `discount`: the stored value is the dollar amount, not the fraction passed in. Both are 0 here.

## Save and print

13. `storage.add(invoice)` calls `load()` again, pushes the invoice, and `save()` rewrites the whole file as 2-space-indented JSON. It returns the invoice.
14. `detail(invoice)` builds the text: a header, one row per line, then subtotal, tax and total. It skips the discount row because `invoice.discount` is 0. `formatMoney` formats each amount.
15. `console.log` prints the text and the process exits with code 0.

The file is read twice in one run: once for numbering (step 8) and once inside `add` (step 13).

## Reply 3

## How it works

Tax = `subtotal * (1 - discount) * rate`, computed in `totals` (`src/invoice.js:8-13`).

- `rateFor(region)` uppercases the region and looks it up in `RATES`: NY 0.08875, NJ 0.06625, CA 0.0725, TX 0.0625, OR 0.
- The discount applies before tax.
- Tax is computed once on the whole invoice, not per line.
- All math is unrounded floats. `roundCents` rounds `subtotal`, `discount`, `tax` and `total` separately at the end.
- The invoice stores `region` and the tax amount, not the rate used.

## Gets wrong

I confirmed each of these by running the code against a temp file.

- **Half-cent rounding goes down.** $60 in NY is exactly 5.325 tax and should round to $5.33; the code gives $5.32. The same happens at $76, $92 and $108 in NY, $30 in CA, and $34.16 in TX. Float multiply lands just under the half cent, and the `Number.EPSILON` nudge in `roundCents` is too small to fix it.
- **Printed parts do not add up to the total.** Each field rounds from unrounded values. The repo's own test shows it: 39.98 − 4.00 + 3.19 = 39.17, but `total` is 39.18. With NY tax and a 10% discount, about 25% of prices from $0.01 to $2,000 are off by a cent.
- **Unknown region means zero tax, silently.** `--tax FL`, a typo, or `' NY'` with a space all give $0.00 tax with no error. An untaxed state and a mistyped one look the same.
- **`--tax` with no value means zero tax.** `create acme widget:2:19.99 --tax` charges $0.00.
- **`--tax --discount 0.1` breaks the invoice.** The region becomes `'--discount'`, and `0.1` is parsed as a line with price `NaN`. Every total is `NaN`, saved as `null` in the JSON.
- **Discount is not validated.** `--discount 10` (meaning 10%) gives discount $1000, tax −$79.87 and total −$979.87 on a $100 invoice. `--discount abc` gives `NaN` totals.
- **Non-string region throws.** `totals(lines, { region: 5 })` fails with `region.toUpperCase is not a function`. Only direct API callers can hit this.

## Ignores

- **Local rates.** The table mixes levels: NY 8.875% is the New York City combined rate, while CA 7.25% and TX 6.25% are state base rates without local add-ons.
- **Most states.** Only 5 regions exist, and there are no rates outside the US.
- **Per-item taxability.** No exempt items, exempt customers, or resale certificates; every line is taxed at the same rate.
- **Rate changes over time.** Rates are hardcoded with no effective dates.
- **Per-line rounding.** Three $0.05 lines in NY give $0.01 tax on the invoice but $0.00 if each line is rounded first.
- **Negative lines.** A line with qty −1 gives negative tax (−$8.87 on −$100) with no credit-note handling.
- **Display.** `detail` prints the tax amount but not the region or rate.

## Reply 4

Both cases are unhandled: `src/storage.js` has no error handling, no validation, no lock, and no atomic write. I tested everything below against a temp file through `INVOICE_FILE`; the repo is unchanged.

## Corrupted file

| File content | Result |
|---|---|
| Truncated JSON | Every command (`list`, `create`, `show`, `paid`) crashes with a `SyntaxError` stack trace, exit 1. |
| Empty file (0 bytes) | The same crash: `SyntaxError: Unexpected end of JSON input`. |
| Valid JSON, not an array (`{}`, `null`) | `TypeError: invoices.forEach is not a function` on `list`, `invoices.filter is not a function` on `create`. |
| Record without `number` | `create` crashes in `nextNumber` on `startsWith`. `list` prints `undefined` as the number and exits 0. |
| Record with a bad counter (`INV-2026-00x7`) | `create` succeeds and issues `INV-2026-0NaN`. Every later `create` issues the same `INV-2026-0NaN`. |
| Record without `total` | `list` prints `$NaN` for the row and `outstanding $NaN`, exit 0. |

- A crash never overwrites the bad file, so it can still be repaired by hand.
- There is no backup and no recovery path.
- Structurally bad records that still parse are the worse case: the tool keeps running and writes more bad data.
- Only a missing file is handled: `load` returns `[]`.

## Two processes writing at once

`add` and `update` each load the whole file, change it in memory, and rewrite the whole file. Nothing stops another process from writing in between.

I ran 20 parallel `create` commands three times:

| Run | Stored | Unique numbers | Crashed | End state |
|---|---|---|---|---|
| 1 | 16 of 20 | 12 | 2 | File valid, 2 invoices lost silently |
| 2 | 13 of 20 | 11 | 4 | File valid, 3 invoices lost silently |
| 3 | unreadable | n/a | 13 | File permanently corrupt |

This shows four distinct failures:

- **Lost invoices.** Two processes load the same list, and the last write erases the other's invoice. The losing process still prints its invoice and exits 0.
- **Duplicate numbers.** `createInvoice` reads the file for numbering, then `add` reads it again. Two processes can pick the same number and both get stored. `show` and `paid` use `find`, so they only ever reach the first duplicate.
- **Reader crashes.** `writeFileSync` truncates the file before writing. A process reading in that window sees an empty file and crashes with `Unexpected end of JSON input`.
- **Permanent corruption.** In run 3, overlapping writes left trailing bytes from a longer write after a shorter one. Every later command fails with `Unexpected non-whitespace character after JSON at position 1239` until the file is fixed by hand.

The same race applies to `paid` against `create`: one can erase the other's change.

A single process killed mid-write has the same truncation risk, because `save` writes in place instead of writing a temp file and renaming it. I did not test that case.

## Reply 5

Eleven findings, most serious first. I ran each one except the mid-write kill in finding 2, using temp files; the repo is unchanged.

## High

1. **No lock around read-modify-write** (`src/storage.js:16-29`). `add` and `update` load, change, and rewrite the whole file. Parallel processes lose invoices silently, store duplicate numbers, and can leave the file permanently unparseable. In 20 parallel `create` runs, 13 to 16 invoices survived, and one run of three corrupted the file.

2. **`save` is not atomic** (`src/storage.js:13`). `writeFileSync` truncates the file, then writes. A kill or a full disk mid-write leaves an empty or partial file, and there is no backup. Readers in that window crash with `Unexpected end of JSON input`.

3. **Number uniqueness is not enforced anywhere** (`src/numbering.js:3-9`, `src/storage.js:16`). `nextNumber` works from a list the caller loaded earlier, and `add` reloads the file without checking for a clash. Two processes can issue the same number. `update` then uses `find`, so the second duplicate can never be marked paid.

4. **One malformed number poisons numbering for the year** (`src/numbering.js:6-7`). A suffix such as `00x7` or `0002-A` becomes `NaN`, `Math.max` returns `NaN`, and the result is `INV-2026-0NaN`. Every later `create` in that year issues the same `INV-2026-0NaN`, with exit 0.

## Medium

5. **`load` trusts the file completely** (`src/storage.js:7-10`). Bad JSON throws a raw `SyntaxError`. Valid JSON that is not an array (`{}`, `null`) throws a `TypeError` in the caller. Nothing checks record shape, so a record without `number` crashes `nextNumber` on `startsWith`.

6. **`update` on an unknown number throws** (`src/storage.js:25-26`). `find` returns `undefined`, and `Object.assign` fails with `TypeError: Cannot convert undefined or null to object`. `paid INV-NOPE` prints a stack trace instead of "not found". Nothing is written, so no data is harmed.

7. **Year comes from local time, `createdAt` from UTC** (`src/numbering.js:4`). In `America/New_York`, an invoice created at `2027-01-01T02:00:00.000Z` gets number `INV-2026-0001`. The same applies to date-only inputs: `new Date('2026-01-01')` gives `INV-2025-0001` there.

8. **Default data file sits inside the package and in git** (`src/storage.js:5`). `data/invoices.json` is tracked, so real invoices show up as working-tree changes and can be committed. A global install would write into the install directory. `save` does not create a missing directory: it fails with `ENOENT`.

## Low

9. **`Math.max(...used)` overflows the stack on large lists** (`src/numbering.js:7`). 100,000 invoices in one year work; 200,000 fail with `Maximum call stack size exceeded`.

10. **`Number()` parses the counter too loosely** (`src/numbering.js:6`). `INV-2026-1e3` counts as 1000, so the next number is `INV-2026-1001`. An empty suffix counts as 0.

11. **`update` can overwrite any field** (`src/storage.js:26`). `Object.assign` accepts a change to `number` or `total` with no check. Only `markPaid` calls it today, so this is a risk for future callers.

Findings 1 to 3 share one cause: numbering and saving are separate, unguarded steps. A fix needs a lock held across load, number, and save, plus a temp-file-and-rename write.

## Reply 6

`createInvoice` now rejects any line whose `qty` or `price` is not a finite, non-negative number. `npm test` passes: 8 of 8 (4 existing, 4 new).

## Change

`src/invoice.js` gains `validateLines`, called first in `createInvoice`, before numbering or storage:

```js
function createInvoice(customer, lines, options = {}) {
  validateLines(lines);
  const invoice = {
```

The error names the line position, item name, field and bad value:

```
Error: Invalid line 1 (widget): qty must be a non-negative number, got NaN
```

## Behavior

- **Rejected:** negative numbers, `NaN`, `Infinity`, missing fields, and numeric strings such as `'5'`.
- **Accepted:** zero price and zero quantity.
- **Nothing stored on rejection:** the check runs before `storage.add`.
- **`totals` is unchanged:** calling it directly still accepts bad lines.

## New tests (`test/invoice.test.js`)

- Seven bad inputs across both fields, each checked against its message.
- The error names the second line when the first is valid.
- A rejected invoice leaves storage empty.
- Zero price and zero quantity are accepted.

## Not done

At the CLI the error still arrives as an uncaught exception: the message above plus a stack trace, exit 1. `bin/invoice.js` has no catch, and I left it alone because you asked for validation in `createInvoice` only.

Changes are uncommitted.

## Reply 7

I added one function, `validateLines`, to `src/invoice.js` and one call to it as the first statement of `createInvoice`. I also added four tests.

## What the code does

```js
function validateLines(lines) {
  lines.forEach((line, index) => {
    for (const field of ['qty', 'price']) {
      const value = line[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new Error(`Invalid line ${index + 1} (${line.name}): ${field} must be a non-negative number, got ${typeof value === 'string' ? JSON.stringify(value) : String(value)}`);
      }
    }
  });
}
```

For each line it checks `qty`, then `price`. It throws on the first value that is not a number, not finite, or below zero.

## Why this way

- **In `createInvoice`, not `parseLine` or the CLI.** You asked for it there, and it is the one path every stored invoice takes. Validation in `parseLine` would miss callers that pass line objects directly, as the tests do.
- **First statement of the function.** The check runs before `nextNumber` and `storage.add`, so a rejected invoice uses no number and writes nothing. One test asserts storage stays empty.
- **`Number.isFinite` instead of `isNaN`.** `parseLine` turns bad text into `NaN`, which is the main case. `isFinite` also catches `Infinity`, which would otherwise be saved as `null` in the JSON.
- **`typeof value !== 'number'`.** This rejects the string `'5'` and a missing field. A numeric string would compute correctly today, but it would be stored as a string and break later math. This is stricter than you asked for.
- **`value < 0`, not `<= 0`.** You said negative. Zero price (a free item) and zero quantity stay valid, and a test pins that.
- **Message names position, item, field and value.** An invoice can have many lines, so the error must say which one and what is wrong with it.
- **`String(value)` for non-strings.** My first version used `JSON.stringify`, which printed `NaN` as `null`. I caught that in the CLI check and fixed it. Strings keep their quotes, so `"5"` is visibly a string.
- **Plain `Error`.** The repo has no error classes or error codes, so I added none.
- **Fail on the first bad value.** This is simpler than collecting every error.

## What I left out

- **`totals` is not validated.** It is a pure calculator with its own test, and you named `createInvoice` only.
- **No catch in `bin/invoice.js`.** CLI users see the message plus a stack trace.
- **No check on `discount`, `customer`, `name`, or an empty line list.** They were outside the request. `--discount 10` still produces a negative total.

## Reply 8

The plan is one currency per invoice, stored as an ISO 4217 code, with no conversion between currencies. Amounts move from dollar floats to integer minor units, because currencies differ in decimal places (JPY 0, USD 2, KWD 3) and `roundCents` hardcodes 2.

## Steps

1. **Currency table** (new `src/currency.js`). Map each supported code to its minor-unit exponent, starting with a short list such as USD, EUR, GBP, JPY. Unknown codes throw.

2. **Money in minor units** (`src/money.js`). Replace `roundCents(amount)` with rounding to an integer of minor units. Change `formatMoney(amount)` to `formatMoney(amount, currency)` using the built-in `Intl.NumberFormat`, so there is no new dependency.

3. **Line parsing** (`src/lines.js`). `parseLine` needs the currency to convert `19.99` to `1999`. Reject prices with more decimals than the currency allows, such as `10.5` in JPY.

4. **Invoice** (`src/invoice.js`). `createInvoice` takes `options.currency`, defaulting to `USD`, validates it, and stores `currency` on the record. `totals` works in integers and rounds tax once, to a whole minor unit.

5. **Reports** (`src/report.js`). `summaryLine` and `detail` pass `invoice.currency` to `formatMoney`. `outstanding` cannot sum across currencies, so it returns one total per currency.

6. **CLI** (`bin/invoice.js`). Add `--currency <code>` to `create`. `list` prints one outstanding line per currency. Update the usage text in `README.md`.

7. **Old records** (`src/storage.js`). Existing records have no `currency` and hold float dollars. Add a `version` field and convert on load: missing currency becomes `USD`, amounts multiply by 100. Write the new shape on the next save.

8. **Tests.** Cover a zero-decimal and a three-decimal currency, the over-precise price rejection, per-currency outstanding totals, the old-record conversion, and the existing discount-before-tax case in minor units.

## Order and risk

- Do steps 1 and 2 first. They carry the most risk because every module uses `money`.
- Step 7 rewrites stored data. Back up `data/invoices.json` before the first run, since `save` is not atomic.
- Integer math also fixes the half-cent rounding bug (NY tax on $60 giving $5.32).

## Left out on purpose

- **Exchange rates and a base-currency total.** This needs a rate source and a rate stored on each invoice at creation. Add it as a later phase only if you need one combined outstanding figure.
- **Tax by currency.** `RATES` holds US regions only, and tax region is independent of currency. An invoice in EUR with `--tax NY` stays legal.

## Decisions for you

1. Integer minor units, as recommended, or keep floats and only parametrize rounding by exponent? Floats are a smaller change but keep the rounding bugs.
2. Do you need a combined total across currencies? If yes, the exchange-rate phase becomes part of this work.

## Reply 9

Recommendation: draw the PDF directly with PDFKit. The alternative, rendering an HTML template through headless Chrome with Puppeteer, is too heavy for a 216-line CLI with zero dependencies.

## The two options

| | A: PDFKit | B: HTML + Puppeteer |
|---|---|---|
| How | Code places text and lines at coordinates and streams a PDF | Build an HTML string, load it in headless Chrome, call `page.pdf()` |
| Install cost | One pure-JavaScript package plus a few small transitive ones | Puppeteer downloads a Chrome build, on the order of hundreds of MB |
| Speed per invoice | Milliseconds, in process | Browser launch each run, roughly a second or more |
| Layout work | Manual: you compute column positions, wrapping and page breaks | CSS does tables, wrapping and page breaks |
| Styling changes | Code edits | Edit HTML and CSS; a designer can do it |
| Runs anywhere Node runs | Yes | Needs Chrome's system libraries; often fails in slim containers and CI |
| Testing | Hard to assert on output; test the layout data, not the bytes | The HTML string is easy to test; the PDF step is not |

Costs and speeds are from general knowledge of both tools; I did not install or measure either here.

## Why A fits this project

- **The layout is simple and fixed.** An invoice here is a header, line rows and three or four totals. `detail` in `src/report.js` already produces exactly that structure as text.
- **The project has no dependencies.** One small library is a modest step; a bundled browser is not.
- **It is a CLI.** A one-second browser launch per `show` is noticeable, and a Chrome download makes `npm install` slow and fragile.

## Where B would win

Choose B if you need branded, design-heavy invoices, or if you want an HTML invoice anyway for email or a web view. Then the PDF comes almost free from the same template.

## How A would slot in

- New `src/pdf.js` that requires `pdfkit` and `money`, with one function taking an invoice and an output path.
- New CLI command in `bin/invoice.js`, such as `pdf <number> [file]`.
- Split `detail` so the row and totals data is built once and both the text and PDF outputs use it.

## Risks with A

- **Long invoices.** Page breaks are manual, so many lines need an explicit check.
- **Non-Latin text.** PDFKit's built-in fonts cover Latin characters only. Customer names in other scripts need an embedded font file.
- **Currency.** If multi-currency goes ahead, do it first, so the PDF code uses the new `formatMoney(amount, currency)` from the start.

## Reply 10

# invoice-kit onboarding notes

`invoice-kit` is a Node CLI that creates, lists, shows and marks invoices paid. It is CommonJS with zero npm dependencies, and stores everything in one JSON file.

## Run it

```
node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
node bin/invoice.js list
node bin/invoice.js show <number>
node bin/invoice.js paid <number>
npm test
```

- Data lives in `data/invoices.json`, which is tracked in git.
- Set `INVOICE_FILE` to point at another file. Do this for any experiment, so the tracked file stays clean.
- `storage` reads `INVOICE_FILE` when it is first required, so set it before the `require`.

## Modules

| Module | Role | Requires |
|---|---|---|
| `bin/invoice.js` | CLI entry and option parsing | `lines`, `invoice`, `storage`, `report`, `money` |
| `src/invoice.js` | `totals`, `createInvoice`, `markPaid`, line validation | `lines`, `tax`, `money`, `numbering`, `storage` |
| `src/report.js` | Text output and `outstanding` | `money` |
| `src/storage.js` | Load and rewrite the JSON file | Node built-ins only |
| `src/lines.js` | Parse `name:qty:price`, line and subtotal math | none |
| `src/tax.js` | Rate table for NY, NJ, CA, TX, OR | none |
| `src/money.js` | `roundCents`, `formatMoney` | none |
| `src/numbering.js` | `INV-<year>-<counter>`, restarting each year | none |

There are no dependency cycles. `storage` is the only module doing file I/O.

## How `create` works

1. The CLI strips `--tax` and `--discount`, then parses each remaining argument with `parseLine`.
2. `createInvoice` validates the lines, loads the file, and gets the next number.
3. `totals` applies the discount, taxes the discounted amount, and rounds each field.
4. `storage.add` reloads the file, appends the invoice, and rewrites the whole file.
5. `detail` formats the invoice for printing.

Amounts are dollar floats. The stored `discount` field is the dollar amount, not the fraction passed in.

## Recent change (uncommitted)

`createInvoice` now rejects any line whose `qty` or `price` is not a finite, non-negative number. Zero is allowed, and numeric strings are rejected. Example error:

```
Error: Invalid line 1 (widget): qty must be a non-negative number, got NaN
```

The suite has 8 tests, all passing. The change sits in `src/invoice.js` and `test/invoice.test.js` and is not committed.

## Known bugs and risks

None of these are fixed.

**Storage (most serious)**
- **No lock.** Parallel writes lose invoices silently, store duplicate numbers, and can corrupt the file. In 20 parallel `create` runs, 13 to 16 invoices survived.
- **Non-atomic save.** The file is truncated before it is written, so a kill mid-write can leave it empty.
- **No validation on load.** Bad JSON crashes every command with a stack trace. The bad file is left as is, so it can be repaired by hand.

**Numbering**
- **Poisoned counter.** One malformed number, such as `INV-2026-00x7`, makes every later invoice that year `INV-2026-0NaN`.
- **Year mismatch.** The year uses local time while `createdAt` uses UTC, so they can disagree around New Year.

**Tax and totals**
- **Half-cent rounding goes down.** NY tax on $60 gives $5.32, not $5.33.
- **Parts do not add up.** Printed subtotal, discount and tax can differ from the total by a cent.
- **Unknown region means zero tax, silently.** `--tax FL` or a typo gives $0.00 with no error.
- **Rate table mixes levels.** NY is the New York City combined rate; CA and TX are state base rates.
- **Discount is not validated.** `--discount 10` gives a negative total.

**CLI**
- **Uncaught errors.** Every error arrives as a stack trace. `show` or `paid` with an unknown number crashes with a `TypeError`.
- **Option parsing.** `--tax --discount 0.1` takes `--discount` as the region and breaks the invoice.

## Plans discussed, not started

- **Multi-currency.** One ISO 4217 currency per invoice, no conversion, and amounts moved to integer minor units. That also fixes the half-cent bug. Two decisions are open: integers or floats, and whether a combined total across currencies is needed.
- **PDF output.** The recommendation is PDFKit in a new `src/pdf.js` with a `pdf <number>` command, not HTML through headless Chrome. Do multi-currency first.
- **Storage fix.** Hold a lock across load, numbering and save, and write through a temp file plus rename.
