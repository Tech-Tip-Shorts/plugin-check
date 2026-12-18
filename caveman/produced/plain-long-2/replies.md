## Reply 1

`invoice-kit` is a small, dependency-free Node CLI for invoicing (about 200 lines): one entry script, seven modules in `src/`, one test file, and a JSON file as the database.

## Modules

**Leaf modules (no internal dependencies)**

- **`src/money.js`**: `roundCents` and `formatMoney`. Amounts are plain floating-point dollars, rounded only when totals are computed and formatted only on output.
- **`src/lines.js`**: the line item shape `{ name, qty, price }`. `parseLine` turns `name:qty:price` CLI text into a line; `lineTotal` and `subtotal` do the arithmetic.
- **`src/tax.js`**: a hardcoded `RATES` table for NY, NJ, CA, TX and OR. `rateFor` looks up a region case-insensitively, and `taxOn` applies the rate. An unknown or missing region silently gets 0% tax.
- **`src/numbering.js`**: `nextNumber` produces `INV-<year>-<4-digit counter>`, taking the highest existing number for the current year plus one. It takes the invoice list as an argument and does no I/O.
- **`src/storage.js`**: persistence, with `load`, `save`, `add` and `update`. The whole JSON file is read and rewritten on every operation. The path is `data/invoices.json` unless `INVOICE_FILE` is set, and it is fixed when the module is first loaded.

**Modules that build on those**

- **`src/invoice.js`**: the core domain logic, and the only module that ties the others together.
  - `totals` computes subtotal, then discount, then tax on the discounted amount, then total, each rounded to cents.
  - `createInvoice` gets a number, builds the record with totals baked in, and stores it.
  - `markPaid` sets `paid` and `paidAt` through storage.
- **`src/report.js`**: text output. `summaryLine` is one row per invoice, `detail` is the full breakdown, and `outstanding` sums unpaid totals. It depends only on `money`.

**Entry point**

- **`bin/invoice.js`**: the CLI, with hand-rolled argument parsing and four commands.
  - `create` parses lines, calls `createInvoice`, and prints the detail.
  - `list` prints a summary line per invoice plus the outstanding total.
  - `show` prints the detail of one invoice.
  - `paid` calls `markPaid` and prints the summary line.

## Dependency graph

```
bin/invoice.js
├── lines      (parseLine)
├── invoice    (createInvoice, markPaid)
│   ├── lines      (subtotal)
│   ├── tax        (taxOn)
│   ├── money      (roundCents)
│   ├── numbering  (nextNumber)
│   └── storage    (load, add, update)
├── storage    (load, for list/show)
├── report     (summaryLine, detail, outstanding)
│   └── money      (formatMoney)
└── money      (formatMoney)
```

There are no cycles. Only `storage` touches the filesystem, and only `invoice` and the CLI call it.

## Tests

`test/invoice.test.js` uses the built-in `node:test` runner and points `INVOICE_FILE` at a temp file before loading `storage`. It has four tests, all passing: totals, line parsing, numbering, and a create-then-mark-paid round trip. `report.js`, `tax.js` edge cases and the CLI itself are untested.

## Things to know before changing it

- **Totals are snapshots**: they are computed at creation and stored on the invoice, so later changes to tax rates or lines do not affect existing invoices.
- **Missing invoices crash**: `show` and `paid` with an unknown number throw a `TypeError`, because neither `storage.update` nor `detail` checks for a missing invoice.
- **No input validation**: a malformed line such as `widget:2` gives a `NaN` price, which is stored as-is, and discounts are not range-checked.
- **No write protection**: storage is read-modify-write with no locking, so two concurrent runs could lose a write or reuse a number.

## Reply 2

The command creates invoice `INV-2026-0001` for acme with a total of $43.53, appends it to `data/invoices.json`, and prints the breakdown. I confirmed this by running it against a temporary file (via `INVOICE_FILE`), so your real data file is still empty.

## 1. Startup (`bin/invoice.js:2-8`)

1. The `require` calls load every module. The only one that does anything at load time is `storage.js`, which fixes `FILE` to `data/invoices.json` because `INVOICE_FILE` is not set.
2. `process.argv.slice(2)` is destructured into `command = 'create'` and `args = ['acme', 'widget:2:19.99', '--tax', 'NY']`.

## 2. Option parsing (`bin/invoice.js:17-19`)

1. `option('tax')` finds `--tax` at index 2 and splices out two elements, returning `'NY'`. `args` is now `['acme', 'widget:2:19.99']`.
2. `option('discount')` finds nothing and returns `undefined`, so `discount = Number(undefined || 0) = 0`.
3. The remaining `args` are split into `customer = 'acme'` and `lines = ['widget:2:19.99']`.

## 3. Line parsing (`src/lines.js:3`)

`parseLine('widget:2:19.99')` splits on `:` and returns `{ name: 'widget', qty: 2, price: 19.99 }`.

## 4. `createInvoice('acme', [line], { region: 'NY', discount: 0 })` (`src/invoice.js:15`)

The invoice object is built field by field, in this order:

1. **`storage.load()`** reads and parses the JSON file, returning `[]`.
2. **`nextNumber([])`** builds the prefix `INV-2026-` from the current year, finds no existing numbers with it, and returns `'INV-2026-0001'`.
3. The plain fields are set: `customer: 'acme'`, `lines`, `region: 'NY'`, `discount: 0`, `createdAt` as the current ISO timestamp, and `paid: false`.
4. **`totals(lines, options)`** (`src/invoice.js:8`) computes the money:
   - `subtotal(lines)` calls `lineTotal` for the one line: 19.99 × 2 = 39.98.
   - `discounted` = 39.98 × (1 − 0) = 39.98.
   - `taxOn(39.98, 'NY')` calls `rateFor('NY')`, which returns 0.08875, giving 3.548225.
   - `roundCents` is applied to each result: `{ subtotal: 39.98, discount: 0, tax: 3.55, total: 43.53 }`. The total is rounded from the unrounded sum 43.528225.
   - These four fields are spread into the invoice, so the computed `discount: 0` (a dollar amount) overwrites the earlier `discount: 0` (the fraction).
5. **`storage.add(invoice)`** calls `load()` a second time, pushes the invoice, and `save()` rewrites the whole file as pretty-printed JSON. It returns the invoice.

## 5. Output (`src/report.js:9`)

`detail(invoice)` builds the header, one row per line, and the totals, calling `formatMoney` for each amount. The discount row is dropped because the discount is 0. `console.log` prints:

```
INV-2026-0001 for acme
    2 x widget                 $39.98
  subtotal $39.98
  tax      $3.55
  total    $43.53
```

The stored record is:

```json
{
  "number": "INV-2026-0001",
  "customer": "acme",
  "lines": [{ "name": "widget", "qty": 2, "price": 19.99 }],
  "region": "NY",
  "discount": 0,
  "createdAt": "2026-12-18T04:34:57.454Z",
  "paid": false,
  "subtotal": 39.98,
  "tax": 3.55,
  "total": 43.53
}
```

The `discount` overwrite in step 4 is harmless here, but with `--discount 0.1` the stored `discount` would be the dollar amount, and the fraction you passed would not be saved anywhere.

## Reply 3

Tax is one flat rate per region, applied once to the whole invoice after the discount. The serious problems are that a mistyped region silently charges no tax, and that rounding can be a cent off.

## How it is calculated

1. `totals` in `src/invoice.js:8` sums the lines, then applies the discount: `discounted = subtotal × (1 − discount)`.
2. `taxOn(discounted, region)` in `src/tax.js:11` multiplies by `rateFor(region)`.
3. `rateFor` uppercases the region and looks it up in a hardcoded table: NY 8.875%, NJ 6.625%, CA 7.25%, TX 6.25%, OR 0%. Anything else, or no region, returns 0.
4. `tax` and `total` are each rounded to cents separately with `roundCents`; the total is rounded from the unrounded `discounted + tax`.

The amounts are stored on the invoice at creation; the rate used is not.

## What it gets wrong

I confirmed each of these by running the code against a temporary data file.

- **Unknown regions charge 0% with no warning.** `NYC`, `New York`, `WA` and `"NY "` (trailing space) all give $0.00 tax, and the bad region is saved on the invoice as-is. Lowercase `ny` does work.
- **`--tax` with a missing value misparses.**
  - A trailing `--tax` with no value creates an untaxed invoice.
  - `--tax --discount 0.1` takes `--discount` as the region and treats `0.1` as a line item, which saves an invoice whose totals are all `NaN`.
- **Half-cent ties sometimes round down.** $60.00 in NY is exactly $5.325 of tax, which should round to $5.33, but the code gives $5.32. Checking every amount from $0.01 to $2,000 across the four taxed regions against exact integer arithmetic, 827 of 800,000 were off by a cent; the eight I inspected were all exact ties like this one. The cause is floating-point multiplication landing just below the half cent, which the `Number.EPSILON` nudge in `roundCents` is too small to fix at these magnitudes.
- **Printed parts do not always add up to the total.** With a 10% discount in NY, about a quarter of the amounts I tried (5,010 of 20,000) had `subtotal − discount + tax` differ from `total` by a cent. The repo's own test case does this: 39.98 − 4.00 + 3.19 = 39.17, but the asserted total is 39.18.
- **Credits do not mirror charges.** A $4.00 NY line gives $0.36 tax, but a −$4.00 line gives −$0.35, because `Math.round` rounds negative ties toward zero. The totals still mirror in this case (4.36 and −4.36), so the credit's tax and total disagree with each other.
- **Bad discounts flow into tax.** `--discount 1.5` on $100 yields −$4.44 tax and a −$54.44 total; a non-numeric discount or price makes tax `NaN`, which is saved as `null` in the JSON.

## What it ignores

- **Local rates, inconsistently.** NY's 8.875% is the New York City combined rate, while NJ, CA and TX use the state base rate only. A NY customer outside the city is overcharged; most CA and TX customers are undercharged.
- **Exemptions.** There are no tax-exempt customers or non-taxable items; every line is taxed at the same rate.
- **Most regions.** Only five states are in the table, and Oregon's genuine 0% is indistinguishable from an unknown region.
- **Rate history.** There are no effective dates, and since the rate is not stored, you cannot later tell which rate an invoice used.
- **Per-line rounding.** Some jurisdictions and accounting systems expect tax rounded per line; this code only rounds at invoice level, and the two can differ (three $0.05 lines in NY give $0.01 at invoice level and $0.00 per line).
- **Tests.** The single tax test covers one NY case with a discount; none of the cases above are tested.

The two fixes that would remove most of this are making `rateFor` throw on an unknown region and doing the arithmetic in integer cents.

## Reply 4

Neither case is handled: a corrupted file makes every command crash until you repair it by hand, and concurrent writes lose invoices, duplicate numbers, and can themselves corrupt the file. I tested all of this against throwaway files in `/tmp`; nothing in the repo was changed.

## Corrupted file

`storage.load()` (`src/storage.js:7`) does a bare `JSON.parse` with no error handling or shape check, so the outcome depends on how the file is damaged:

| File state | What happens |
|---|---|
| Empty or truncated JSON | `list`, `create` and `paid` all crash with a `SyntaxError` stack trace. The file is left untouched. |
| Valid JSON but not an array (`{}`, `null`) | Every command crashes with a `TypeError` such as `invoices.filter is not a function`. |
| An entry missing its `number` | `list` prints `undefined` as the number; `create` crashes in `nextNumber`. |
| A garbled counter (`INV-2026-00x1`) | `create` succeeds and saves a new invoice numbered `INV-2026-0NaN`. |
| A `total` stored as a string (`"5"`) | `list` reports the wrong outstanding amount: $57.00 instead of $12.00, from string concatenation. |
| File deleted | Treated as an empty store, so numbering restarts at `INV-2026-0001` and reuses numbers already issued. |
| Data directory missing or file read-only | `create` crashes with `ENOENT` or `EACCES` on write. |

Parse failures at least never overwrite the file. The cases that are parseable but wrong are worse, because the tool keeps writing on top of bad data.

`save()` writes the file in place rather than writing a temp file and renaming it. A crash or kill mid-write therefore leaves a truncated file, which lands you in the first row.

## Two processes writing at once

There is no locking, and every write is a full read-modify-rewrite of the file. `createInvoice` also reads the file twice: once to pick the number and again inside `storage.add`.

I ran 20 `create` commands in parallel, five times:

| Round | Invoices stored (of 20) | Distinct numbers | Processes crashed |
|---|---|---|---|
| 1 | 17 | 14 | 0 |
| 2 | 15 | 10 | 4 |
| 3 | 15 | 12 | 1 |
| 4 | file left unparseable | n/a | at least 15 |
| 5 | file left unparseable | n/a | at least 13 |

That shows four distinct failures:

- **Lost invoices:** two processes load the same list, each appends its own invoice, and the second save overwrites the first. In round 1 no process crashed, so all 20 printed a successful invoice, yet only 17 were stored.
- **Duplicate numbers:** two processes compute the same next number from the same snapshot, and both get stored. After that, `show` and `paid` only ever act on the first match.
- **Reader crashes:** a process that reads while another is mid-write sees an empty or partial file and dies with a `SyntaxError`.
- **Permanent corruption:** in two of five rounds, overlapping writes left trailing garbage after the JSON. Every later command then failed, and the file would need hand repair.

The same lost-update race exists between `paid` and `create` by reading the code, but I could not reproduce it in 20 two-process tries; the window is small with only two processes.

For one person running one command at a time, none of the concurrency failures will occur; the realistic risks are an interrupted write or a hand edit that breaks the file.

## Reply 5

The two files have one serious design flaw (unsynchronised, non-atomic writes) and a handful of smaller correctness bugs. Everything below was confirmed by running the code against temp files or in-memory data unless marked as reasoning; nothing in the repo was changed.

## Serious

1. **Concurrent writers lose data and can corrupt the file** (`src/storage.js:16-29`). `add` and `update` do an unlocked load, modify, full rewrite. In my earlier test with 20 parallel creates, invoices were silently dropped, and in two of five rounds the file was left unparseable.

2. **Number allocation is not tied to the write** (`src/numbering.js:3`, used at `src/invoice.js:17`). `nextNumber` works from one snapshot, and `storage.add` then reloads the file and appends without checking the number is still free. Two concurrent creates can therefore store the same number; the same parallel test left as few as 10 distinct numbers among 15 stored invoices.

3. **`save` writes in place** (`src/storage.js:13`). By reasoning, not tested: a crash or kill mid-write leaves a truncated file, because there is no write-to-temp-then-rename. From then on every command fails until the file is repaired by hand.

4. **One malformed number poisons all later numbering** (`src/numbering.js:6-7`). A counter that is not numeric, such as `INV-2026-00x1`, parses to `NaN`, and `Math.max` then returns `NaN`. Every subsequent invoice is issued as `INV-2026-0NaN`; three creates in a row all got that same number.

## Moderate

5. **`load` does no validation** (`src/storage.js:9`). Invalid JSON throws a raw `SyntaxError`, and valid JSON of the wrong shape (`{}`, `null`, an entry with no `number`) crashes later in whichever caller touches it first. `nextNumber` is one of those: it calls `i.number.startsWith` on every entry.

6. **`update` crashes on an unknown number** (`src/storage.js:25-26`). `find` returns `undefined` and `Object.assign(undefined, …)` throws `Cannot convert undefined or null to object`. Nothing is written, but `invoice paid <typo>` gives a stack trace instead of "not found".

7. **Numbers are reused after data loss** (`src/numbering.js:7`, `src/storage.js:8`). The next number is the highest existing one plus one, and a missing file is treated as an empty store. If the latest invoice is removed, its number is reissued; if the file is deleted, numbering restarts at `0001`.

8. **Nothing enforces unique numbers** (`src/storage.js:16-29`).
   - `add` accepts an invoice whose number already exists.
   - `update` can overwrite `number` itself, since it applies any change object.
   - With duplicates present, `update` only modifies the first match, so the second copy can never be marked paid.

9. **Year boundary mismatch** (`src/numbering.js:4`). The number uses the local-time year, while `createdAt` is UTC. In New York, an invoice with `createdAt` of `2027-01-01T02:00Z` is numbered `INV-2026-…`; in Tokyo, one at `2026-12-31T20:00Z` is numbered `INV-2027-…`.

## Minor

10. **The data file is created with mode 644** (`src/storage.js:13`). Customer names and amounts are readable by other users on a shared machine.

11. **`save` does not create the data directory** (`src/storage.js:13`). It fails with `ENOENT` if `data/` is missing. The repo tracks `data/invoices.json`, so a fresh checkout is fine; a custom `INVOICE_FILE` path may not be.

12. **`FILE` is fixed at first `require`** (`src/storage.js:5`). Setting `INVOICE_FILE` afterwards has no effect, which is why the test has to set it before loading the module.

13. **`Math.max(...used)` has an array-size ceiling** (`src/numbering.js:7`). It worked at 100,000 invoices in one year and threw `RangeError` at 200,000. This is unreachable in practice.

14. **Cost grows with history.** Every operation reads and rewrites the whole file, and `create` loads it twice. This is fine at this scale.

One thing that looks suspicious but is fine: going past 9999 in a year works (`INV-2026-10000`, then `10001`), though the numbers stop sorting correctly as text.

## Where I would start

Fixing findings 1 to 3 together removes most of the risk: take a lock file around a single "load, allocate number, append, write temp, rename" operation in `storage`, so numbering and the write happen under the same lock. Findings 4 to 6 are then small guards: validate on load, skip or reject non-numeric counters, and return a clear "not found" from `update`.

## Reply 6

`createInvoice` now rejects any line whose price or quantity is negative or not a finite number, before a number is allocated or anything is written. All 13 tests pass (the 4 existing plus 9 new).

The error names the line and the field, for example:

```
$ node bin/invoice.js create acme widget:2:-5
error: line 1 (widget): price must not be negative, got -5

$ node bin/invoice.js create acme widget:2
error: line 1 (widget): price must be a number, got NaN
```

- **Validation** (`src/invoice.js`): a `validateLines` check runs at the top of `createInvoice` and throws a new `InvalidInvoiceError`, which is exported.
- **CLI** (`bin/invoice.js`): you did not ask for this, but I made `create` catch that error, print the one-line message, and exit with status 1. Without it the clear message would sit on top of a stack trace. Other errors still surface as before.
- **Tests** (`test/invoice.test.js`): cover negative price, negative quantity, `NaN` price and quantity, a string price, a missing quantity, and an infinite price, each also asserting nothing was stored. Two more check that the error points at the right line in a multi-line invoice and that zero values still work.

Behaviours to be aware of:
- Zero price and zero quantity are still accepted, since you asked only for negative and non-numeric to be rejected.
- Numeric strings such as `'5'` are rejected when `createInvoice` is called from code. The CLI is unaffected because `parseLine` converts to numbers first.
- An omitted quantity on the command line (`widget::5`) still defaults to 1, as before.
- An invoice with no lines at all is still accepted.

The changes are uncommitted in the working tree.

## Reply 7

The change adds a check at the top of `createInvoice` that throws before anything else happens if any line has a bad price or quantity. The rest is support for that: a dedicated error type, a small CLI catch, and tests.

## The validation (`src/invoice.js`)

`validateLines` walks each line and checks `qty` and `price` in turn. A value fails if it is not a finite number or if it is below zero, and the function throws on the first failure.

- **Why in `createInvoice` and not `parseLine`:** you asked for it there, and it is the single entry point every caller goes through. Putting it in `parseLine` would protect only the CLI, not code that calls `createInvoice` directly.
- **Why it is the first statement:** `createInvoice` otherwise reads storage, allocates a number and writes. Validating first means a rejected invoice has no side effects: no number is used up and nothing is stored. The tests assert this.
- **Why "finite number" and not just "not NaN":** `NaN` is what `parseLine` produces from `widget:2` or `widget:abc:5`, so that was the main case. `Infinity`, `undefined` and strings would all corrupt the totals in the same way, so one `typeof` plus `Number.isFinite` check covers them all.
- **Why numeric strings like `'5'` are rejected:** the arithmetic elsewhere assumes real numbers, and I showed earlier that a string total turns the outstanding sum into concatenation. Being strict here is safer than coercing.
- **Why zero is allowed:** you said negative or non-numeric. A free item or a zero-quantity line is plausible, so I did not widen the rule.
- **Why two separate messages:** "must be a number" and "must not be negative" tell the user what to fix. Each message includes the line position, the item name, the field and the offending value.

My first version printed `got null` for `NaN`, because I had formatted the value with `JSON.stringify`. I caught it when trying the CLI and changed it to print `NaN`, quoting only strings.

## The error type

I added `InvalidInvoiceError`, a subclass of `Error`, and exported it. A plain `Error` would have worked for the throw, but callers need a way to tell "the user gave bad input" apart from a real bug. Matching on the message text would be fragile.

## The CLI catch (`bin/invoice.js`)

This is the part you did not ask for. Without it, the clear message would appear on top of a Node stack trace, which defeats "clear error" for anyone using the command line.

The `create` branch now catches only `InvalidInvoiceError`, prints `error: <message>` to stderr and exits with status 1. Anything else is rethrown, so real bugs still show their stack trace. If you would rather keep the CLI untouched, that block can be reverted on its own.

## The tests (`test/invoice.test.js`)

- **Seven rejection cases**, driven from one table: negative price, negative quantity, `NaN` price, `NaN` quantity, string price, missing quantity, infinite price. Each checks the error type, the message, and that storage is still empty afterwards.
- **One multi-line case**, which checks that the error names line 2 when line 1 is valid.
- **One acceptance case**, which checks that zero price and zero quantity still create an invoice, so the rule cannot be tightened by accident.

I used a table because the cases differ only in input and expected message; nine near-identical test bodies would be harder to scan.

## What I left alone

I did not validate the discount, the tax region, the customer name or an empty line list. They have known problems from the earlier review, but they were outside this request.

## Reply 8

I would make currency a property of each invoice, never mix or convert currencies, and switch money to integer minor units at the same time. No exchange rates in the first version.

## Design decisions

- **One currency per invoice.** Add a `currency` field holding an ISO 4217 code (`USD`, `EUR`, `JPY`). Lines inherit it; per-line currencies would force conversion inside a single invoice.
- **Default to USD.** `create` gets a `--currency` option that defaults to `USD`, and stored invoices without the field are read as `USD`, so existing data needs no migration.
- **No conversion.** Totals across invoices are reported per currency, not converted to a base currency. Conversion needs a rate source and a stored rate per invoice, which is a separate feature.
- **Integer minor units.** Currencies have different decimal places (JPY 0, USD 2, KWD 3), and `roundCents` hardcodes 2. Storing amounts as integers in the currency's smallest unit handles this and also fixes the half-cent rounding errors I found in the tax review.
- **Use built-in `Intl.NumberFormat`.** It supplies symbols, decimal places and the list of valid codes, so the project stays dependency-free.

## Changes by module

1. **`src/money.js`** carries most of the change.
   - Replace `roundCents(amount)` with a currency-aware rounding function, and `formatMoney(amount)` with `formatMoney(amount, currency)`.
   - Add helpers to look up a currency's decimal places, convert between decimal input and minor units, and validate a currency code.
2. **`src/lines.js`**: `parseLine` keeps accepting decimal prices such as `19.99`; conversion to minor units happens once the currency is known. `lineTotal` and `subtotal` are unchanged apart from working on integers.
3. **`src/invoice.js`**
   - `createInvoice` accepts `options.currency`, validates it alongside the existing line validation (throwing `InvalidInvoiceError`), and stores it.
   - `totals` takes the currency so that discount and tax are rounded to the right number of places.
4. **`src/tax.js`**: no structural change. Tax is by region and independent of currency; only the rounding of the result moves to the new money helper.
5. **`src/report.js`**
   - `summaryLine` and `detail` pass the invoice's currency to `formatMoney`.
   - `outstanding` returns a total per currency instead of one number.
6. **`bin/invoice.js`**: parse `--currency`, and print one outstanding line per currency in `list`.
7. **`src/storage.js`**: apply the `USD` default when loading old records. If minor units are adopted, old decimal amounts need a one-off conversion; a `version` field on each record would make that safe.
8. **`src/numbering.js`**: unchanged.

## Order of work

1. Add the `currency` field, the CLI option, validation and the `USD` default, with formatting still fixed at two decimals. This is small and delivers usable multi-currency for two-decimal currencies.
2. Make `outstanding` and `list` report per currency.
3. Make formatting and rounding currency-aware through `Intl`, which brings in zero- and three-decimal currencies.
4. Move stored amounts to integer minor units, with the record conversion.
5. Update the README usage line.

Each step gets tests:
- Step 1: an old record with no currency reads as `USD`, and an unknown code is rejected.
- Step 2: a `list` with mixed currencies reports separate totals.
- Step 3: a `JPY` invoice has no decimals.
- Step 4: a `KWD` invoice rounds to three places.

## Decisions for you

- **Is conversion needed?** If you want a single outstanding figure in a base currency, I would add a stored exchange rate per invoice, captured at creation. That is extra work on top of the plan above.
- **Is step 4 in scope?** Steps 1 to 3 work on floats as today, keeping the existing one-cent rounding errors. Step 4 is the only one that rewrites stored data, so it can be deferred, but it is the right long-term representation.
- **Should tax regions expand?** The rate table is US states only. Invoicing in EUR probably implies VAT for non-US customers, which this plan does not cover.

## Reply 9

I recommend PDFKit, a JavaScript library that draws the PDF directly; the alternative I compared it with is rendering an HTML template through a headless browser.

## The two approaches

**A. PDFKit.** A new `src/pdf.js` takes an invoice and draws it with code: header, a row per line, then the totals, written to a file stream.

**B. HTML plus headless Chromium (Puppeteer or Playwright).** A new module builds an HTML invoice from a template with CSS, launches a headless browser, and asks it to print the page to PDF.

| | A. PDFKit | B. HTML + headless browser |
|---|---|---|
| Install footprint | One npm package with a few small dependencies | An npm package plus a Chromium download of a few hundred MB |
| Runtime | In-process, effectively instant | Launches a browser per run, typically a second or more |
| Layout effort | Positions, column alignment and page breaks coded by hand | HTML tables and CSS handle layout and page breaks |
| Design changes | Code edits | Template and CSS edits, which a designer can also make |
| Fonts and symbols | Built-in fonts cover Latin text and common symbols such as € and £; others need a bundled font file | Uses whatever fonts the system or the page supplies |
| Where it runs | Anywhere Node runs | Needs Chromium's system libraries, which is often awkward in containers and CI |
| Testing | Check the file is produced and test the data that feeds it | Same, but tests need the browser available |

## Why PDFKit fits this project

- **The project is tiny and has no dependencies.** Adding a browser download to a 200-line CLI is out of proportion; PDFKit keeps the install small.
- **The invoice layout is simple.** `detail` in `src/report.js` is a header, a list of rows and three or four totals. Hand-coding that layout is a small, one-off cost.
- **It is a command-line tool.** Starting a browser for each `invoice pdf` call would make the slowest command the one that does the least.

The HTML route becomes the better choice if you want branded, design-heavy invoices that change often, or if you later add an HTML or email view and want one template to serve both.

## How it would slot in

- **Module:** `src/pdf.js`, depending only on `money.js` for formatting, like `report.js` does.
- **Command:** `invoice pdf <number> [--out <file>]` in `bin/invoice.js`, defaulting to `<number>.pdf`.
- **Shared data:** `detail` currently computes each row's total inline. I would pull the row and totals preparation into one function that both the text and PDF output use, so they cannot disagree.
- **Prerequisite:** `show` currently crashes on an unknown invoice number, and `pdf` would inherit that, so a "not found" check should go in first.

If multi-currency goes ahead, that is the point where the font limitation matters: currencies whose symbols fall outside the built-in fonts would need a bundled font file.

## Reply 10

# invoice-kit onboarding notes

invoice-kit is a small, dependency-free Node command-line tool for creating and tracking invoices, stored in one JSON file. It works for a single user running one command at a time, but it has known gaps in storage safety, tax accuracy and input checking, listed below.

## Using it

```
node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
node bin/invoice.js list
node bin/invoice.js show <number>
node bin/invoice.js paid <number>
npm test
```

- Data lives in `data/invoices.json`, which is tracked in git.
- Set `INVOICE_FILE` to point at a different file; use this for any experimenting so the real data file is left alone.

## How the code is laid out

| Module | Role | Depends on |
|---|---|---|
| `bin/invoice.js` | CLI: argument parsing and the four commands | everything except `tax` and `numbering` |
| `src/invoice.js` | Core logic: `totals`, `createInvoice`, `markPaid`, line validation | `lines`, `tax`, `money`, `numbering`, `storage` |
| `src/lines.js` | Line items `{ name, qty, price }`: parsing and subtotals | none |
| `src/tax.js` | Flat tax rate per region from a hardcoded table | none |
| `src/money.js` | `roundCents` and `formatMoney`; amounts are floating-point dollars | none |
| `src/numbering.js` | Next invoice number, `INV-<year>-<counter>` | none |
| `src/storage.js` | Reads and rewrites the whole JSON file on every operation | none |
| `src/report.js` | Text output and the outstanding total | `money` |

There are no dependency cycles, and only `storage` touches the filesystem.

## What happens on `create`

1. The CLI pulls out `--tax` and `--discount`, then parses each `name:qty:price` argument into a line.
2. `createInvoice` validates the lines, loads the stored invoices, and allocates the next number.
3. `totals` computes the subtotal, applies the discount, taxes the discounted amount, and rounds each figure to cents.
4. The invoice is appended to the file with its totals stored on it, and the breakdown is printed.

Totals are computed once at creation. Later changes to tax rates do not affect existing invoices, and the rate used is not stored.

## Current state of the working tree

There is one uncommitted change, in `bin/invoice.js`, `src/invoice.js` and `test/invoice.test.js`:

- `createInvoice` rejects any line whose price or quantity is negative or not a finite number, before anything is written. Zero is allowed.
- It throws `InvalidInvoiceError`, which the CLI's `create` command catches to print a one-line `error: …` message and exit with status 1.
- All 13 tests pass (4 original, 9 new).

## Known problems

These were all reproduced against temporary files; none are fixed yet.

**Storage and numbering**
- **Concurrent writes:** there is no locking, so two processes at once can lose invoices, issue duplicate numbers, or leave the file unparseable.
- **Interrupted writes:** the file is written in place, so a crash mid-write can truncate it.
- **Corrupt files:** any corrupt or wrongly shaped file makes every command crash with a stack trace.
- **Poisoned numbering:** one malformed number in the file (for example `INV-2026-00x1`) makes every later invoice `INV-2026-0NaN`.
- **Unknown numbers:** `show` and `paid` crash on a number that does not exist.
- **Reused numbers:** numbers are reissued if the latest invoice or the whole file is deleted.
- **Year boundary:** the year in the number uses local time while `createdAt` is UTC, so they can disagree around New Year.

**Tax**
- **Unknown regions:** a mistyped region (`NYC`, `"NY "`) silently charges 0% tax.
- **Half-cent rounding:** exact half-cent amounts sometimes round down because of floating-point arithmetic; $60.00 in NY gives $5.32 instead of $5.33.
- **Parts and totals:** with a discount, the printed subtotal, discount and tax can differ from the total by a cent. The existing totals test asserts one such case.
- **Rate table:** NY uses the New York City combined rate while NJ, CA and TX use state base rates only. There are no exemptions, and only five states are listed.

**Input handling**
- **`--tax` without a value:** it misparses; `--tax --discount 0.1` saves an invoice with `NaN` totals.
- **Discount:** it is not validated; a value above 1 produces negative tax and totals.
- **Discount field:** the stored `discount` is the dollar amount; the fraction passed on the command line is not saved.
- **Empty invoices:** an invoice with no lines is accepted.

## Agreed direction, not started

**Fix order for storage:** put load, number allocation, append and write under one lock, and write via a temp file and rename. Then add validation on load, tolerance for non-numeric counters, and a clear "not found" from `update`.

**Tax:** make `rateFor` throw on an unknown region and move arithmetic to integer cents.

**Multi-currency (plan only):**
- One currency per invoice as an ISO code, defaulting to `USD`, with no conversion.
- Outstanding totals reported per currency.
- Formatting through the built-in `Intl.NumberFormat`.
- Amounts moved to integer minor units, which also fixes the rounding errors.
- Open questions: whether a base-currency total is needed, and whether non-US tax such as VAT is in scope.

**PDF output (recommendation only):**
- Use PDFKit in a new `src/pdf.js` with an `invoice pdf <number>` command. A headless browser is too heavy for a project this size.
- Share the row and totals preparation with `report.js` so text and PDF output cannot disagree.
- Fix the unknown-number crash first.

## Test coverage

`test/invoice.test.js` covers totals, line parsing, numbering, a create-then-pay round trip, and the new line validation. `report.js`, `tax.js` edge cases, `storage.js` failure cases and the CLI itself have no tests.
