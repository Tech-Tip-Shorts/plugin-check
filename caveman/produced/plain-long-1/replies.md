## Reply 1

`invoice-kit` is a small dependency-free Node CLI for invoicing (about 200 lines): one entry point, seven modules in `src/`, one test file, and a JSON file as the database.

## Modules

**Leaf modules (no internal imports)**

- **`src/money.js`**: `roundCents` and `formatMoney` (`$12.34`, with a leading `-` for negatives). Amounts are plain floating-point dollars, rounded only at the edges.
- **`src/lines.js`**: the line-item shape `{ name, qty, price }`. `parseLine` turns the CLI's `name:qty:price` into an object; `lineTotal` and `subtotal` do the arithmetic, unrounded.
- **`src/tax.js`**: a hardcoded `RATES` table for NY, NJ, CA, TX and OR. `rateFor` is case-insensitive and returns 0 for a missing or unknown region; `taxOn` multiplies an amount by the rate.
- **`src/numbering.js`**: `nextNumber(invoices, now)` produces `INV-<year>-<4-digit counter>`, taking the highest existing counter for the current year plus one. It is pure: the invoice list and the clock are passed in.
- **`src/storage.js`**: the only module that touches the filesystem. It offers `load`, `save`, `add` and `update` over a single JSON array, rewriting the whole file each time. The path is `data/invoices.json` unless `INVOICE_FILE` is set, and it is fixed when the module is first loaded.

**Composing modules**

- **`src/invoice.js`**: the domain core, with three functions:
  - `totals` computes subtotal, then discount, then tax on the discounted amount, then total, rounding each output field.
  - `createInvoice` assembles the record (number, customer, lines, region, discount, timestamp, `paid: false`, totals) and persists it.
  - `markPaid` sets `paid` and `paidAt` through storage.
- **`src/report.js`**: text output only. `summaryLine` is the one-row view, `detail` is the full invoice view, and `outstanding` sums the totals of unpaid invoices.

**Entry point**

- **`bin/invoice.js`**: parses `argv` by hand and dispatches the four commands `create`, `list`, `show` and `paid`. The `--tax` and `--discount` options are spliced out of the argument list before the positional arguments are read.

## Dependencies

```
bin/invoice.js
 ├── lines      (parseLine)
 ├── invoice    (createInvoice, markPaid)
 │    ├── lines      (subtotal)
 │    ├── tax        (taxOn)
 │    ├── money      (roundCents)
 │    ├── numbering  (nextNumber)
 │    └── storage    (load, add, update)
 ├── storage    (load, for list/show)
 ├── report     (summaryLine, detail, outstanding)
 │    └── money      (formatMoney)
 └── money      (formatMoney)
```

The graph is a strict three-layer tree with no cycles: the CLI, then `invoice` and `report`, then the leaves.

- **`invoice` and `report` don't know about each other.** Report works purely on the stored invoice shape, so the only thing coupling them is the record's field names.
- **Writes go through `invoice`, reads bypass it.** The CLI calls `storage.load()` directly for `list` and `show`.
- **`numbering` and `storage` are decoupled.** `invoice.js` loads the list and hands it to `nextNumber`.

## Data flow for `create`

1. The CLI parses each line argument with `parseLine`.
2. `createInvoice` calls `storage.load()` and `nextNumber` to get the invoice number.
3. `totals` runs `subtotal`, applies the discount, calls `taxOn`, and rounds with `roundCents`.
4. `storage.add` reloads the file, appends the invoice and saves.
5. The CLI prints `report.detail(invoice)`.

## Tests

`test/invoice.test.js` runs under `node --test` and has four tests: discount-before-tax totals, line parsing, number increment, and a create-then-mark-paid round trip. It sets `INVOICE_FILE` to a temp path before requiring anything, which is needed because of the load-time path in `storage.js`. `report`, `tax` and the CLI have no direct tests.

## Rough edges

- **Missing invoice crashes:** `show` and `paid` with an unknown number throw a `TypeError`, because neither `storage.update` nor `detail` checks for a missing invoice.
- **No input validation:** a malformed line such as `widget:2` gives a `NaN` price that flows into the totals and is written to the file as `null`.
- **Duplicated line total:** `report.detail` recomputes `l.price * l.qty` instead of using `lines.lineTotal`.
- **Float drift in `outstanding`:** it sums rounded totals without rounding the result, though `formatMoney` hides this at display time.
- **Unsafe concurrent writes:** every write is a full load-modify-save of the file, so two simultaneous `create` runs could produce duplicate numbers or lose an invoice.

## Reply 2

The command creates invoice `INV-2026-0001` for $43.53 ($39.98 plus $3.55 NY tax), appends it to `data/invoices.json`, and prints the detail view. I confirmed this by running it against a temporary file, so your real data file is untouched.

## 1. Startup (`bin/invoice.js:2-8`)

1. Node loads the `require`s. Loading `src/invoice.js` pulls in `lines`, `tax`, `money`, `numbering` and `storage`.
2. When `storage.js` loads, it fixes `FILE` to `data/invoices.json`, since `INVOICE_FILE` isn't set.
3. `process.argv.slice(2)` is destructured into `command = 'create'` and `args = ['acme', 'widget:2:19.99', '--tax', 'NY']`.

## 2. Argument parsing (`bin/invoice.js:16-20`)

1. **`option('tax')`** finds `--tax` at index 2 and splices out two elements, returning `'NY'`. `args` is now `['acme', 'widget:2:19.99']`.
2. **`option('discount')`** finds nothing and returns `undefined`, so `discount = Number(undefined || 0) = 0`.
3. Destructuring gives `customer = 'acme'` and `lines = ['widget:2:19.99']`.
4. **`parseLine('widget:2:19.99')`** (`src/lines.js:3`) splits on `:` and returns `{ name: 'widget', qty: 2, price: 19.99 }`.

## 3. `createInvoice('acme', [line], { region: 'NY', discount: 0 })` (`src/invoice.js:15`)

The object literal's fields are evaluated top to bottom:

1. **`storage.load()`** (`src/storage.js:7`) reads and parses the file, returning `[]`.
2. **`nextNumber([])`** (`src/numbering.js:3`) builds the prefix `INV-2026-` from the local-time year. No existing numbers match, so the counter is 1 and the result is `'INV-2026-0001'`.
3. The plain fields are set: `customer`, `lines`, `region: 'NY'`, `discount: 0`, `createdAt` (current time in ISO format) and `paid: false`.
4. **`totals(lines, options)`** (`src/invoice.js:8`) computes the amounts:
   - **`subtotal(lines)`** calls **`lineTotal`**, giving `19.99 * 2 = 39.98`.
   - `discounted = 39.98 * (1 - 0) = 39.98`.
   - **`taxOn(39.98, 'NY')`** calls **`rateFor('NY')`**, which returns `0.08875`, so the tax is `3.5482249999999995`.
   - **`roundCents`** runs four times and produces `{ subtotal: 39.98, discount: 0, tax: 3.55, total: 43.53 }`. The total is rounded from `43.528225`.
5. The totals are spread into the invoice. The spread's `discount` (a dollar amount) overwrites the earlier `discount` field (the fraction).
6. **`storage.add(invoice)`** (`src/storage.js:16`) calls `load()` a second time, pushes the invoice, and `save()` rewrites the whole file as pretty-printed JSON. It returns the invoice.

## 4. Output (`bin/invoice.js:21`)

**`detail(invoice)`** (`src/report.js:9`) builds one row per line and calls **`formatMoney`** for each amount. The discount row is dropped because `invoice.discount` is `0`. `console.log` prints:

```
INV-2026-0001 for acme
    2 x widget                 $39.98
  subtotal $39.98
  tax      $3.55
  total    $43.53
```

The process then exits with code 0.

## Things this trace exposes

- **`discount` changes meaning:** the stored field ends up holding dollars, not the fraction you passed. With `--discount 0.1` the record would store `4`, and the original rate is lost.
- **Tax is rounded once, on the invoice:** it is computed on the unrounded discounted subtotal, not per line.
- **The file is read twice:** once for numbering and once inside `add`. That gap is where two concurrent `create` runs could be given the same number.

## Reply 3

Tax is one flat rate per region, applied to the discounted subtotal of the whole invoice and rounded once to cents. It handles the simple case correctly but silently charges zero tax on any region it doesn't recognise, and it mis-rounds some exact half-cent amounts. I ran each case below against a temp file to confirm.

## How it's calculated

1. `rateFor(region)` (`src/tax.js:5`) uppercases the region and looks it up in a hardcoded table: NY 8.875%, NJ 6.625%, CA 7.25%, TX 6.25%, OR 0%. A missing or unknown region returns 0.
2. `totals` (`src/invoice.js:8`) computes `discounted = subtotal * (1 - discount)`, then `tax = discounted * rate`, all in unrounded floating point.
3. `roundCents` is applied separately to subtotal, discount, tax and `discounted + tax`. The rounded values are stored on the invoice; the rate itself is not.

## What it gets wrong

- **Unknown regions silently mean no tax.** `--tax NYC`, `--tax " NY"` (stray space) and `--tax` with no value all produce $0.00 tax with no warning. The stored invoice looks the same as a legitimate zero-rate Oregon one.
- **Half-cent rounding goes the wrong way.** $60.00 in NY is exactly $5.325 tax, which should round to $5.33 but comes out as $5.32. I found the same error at $76, $92, $108 and hundreds of other NY amounts. The `Number.EPSILON` nudge in `roundCents` is too small to help at these magnitudes.
- **The printed parts don't always add up to the total.** Each field is rounded independently from unrounded values. The repo's own test case shows it: subtotal 39.98, discount 4.00, tax 3.19 gives 39.17, but the total is 39.18.
- **Negative amounts round asymmetrically.** A $4 NY line gives $0.36 tax, but a -$4 credit gives -$0.35, so a credit doesn't exactly cancel the original invoice.
- **Discount isn't validated, and it feeds the tax.**
  - `--discount 10` (meaning 10%) is taken as 1000%, giving -$79.87 tax on a $100 invoice.
  - `--discount 10%` becomes `NaN`, prints `$NaN` and is stored as `null`.
- **Flag parsing can swallow arguments.** `--tax --discount 0.1` sets the region to `"--discount"` (so no tax) and turns `0.1` into a line item with a `NaN` price.

## What it ignores

- **Local rates.** There is one rate per state. NY's 8.875% is the New York City combined rate, while CA's 7.25% and TX's 6.25% are state base rates that local taxes add to.
- **Per-item taxability.** Every line is taxed at the same rate, with no exempt items, exempt customers or separate treatment of shipping.
- **Rate history.** The rate used isn't saved and the table has no effective dates. If you edit `RATES`, old invoices keep their totals but can't be reproduced or audited.
- **Tests.** `tax.js` has no direct tests; the only coverage is the single NY case in the totals test.

The first fix I'd make is to have `rateFor` throw on an unknown region, since that failure is silent and undercharges. The second is to do the arithmetic in integer cents, which fixes the half-cent and add-up problems together.

## Reply 4

Neither case is handled: a corrupted file makes every command crash with a raw stack trace, and concurrent writes lose invoices, duplicate numbers, and can corrupt the file permanently. I reproduced all of it against a temp file; nothing in the repo was changed.

## Corrupted file

`storage.load()` (`src/storage.js:7`) is a bare `JSON.parse` with no error handling and no check on the shape of the data.

| File state | What happens |
|---|---|
| Truncated or invalid JSON, or an empty file | Every command (`list`, `show`, `create`, `paid`) dies with an uncaught `SyntaxError`, exit 1. |
| Valid JSON but not an array (`{}`, `null`) | `TypeError` from whichever caller touches it first (`invoices.forEach` / `invoices.filter is not a function`). |
| A record missing `number` | `list` prints `undefined` as the number; `create` crashes in `nextNumber` on `i.number.startsWith`. |
| A record missing `customer` or `total` | `list` crashes in `summaryLine`; `create` still works. |
| A number with a mangled counter (`INV-2026-00x1`) | `create` succeeds and stores a new invoice numbered `INV-2026-0NaN`. |
| File missing | Treated as empty; `list` prints `outstanding $0.00`. |
| Directory missing | Reads work as above, but `create` crashes with `ENOENT` on write. |

- **The crashes are safe for the data.** They happen before any write, so the bad file is left as it was and can be repaired by hand.
- **There is no recovery path.** There is no backup, no temp file, and no message telling you which file is broken.
- **The `0NaN` case is the dangerous one.** It succeeds silently and writes bad data.

## Two processes writing at once

There is no locking, and `save()` uses `writeFileSync`, which truncates the file and then writes it in place. That produces three distinct failures.

1. **Lost updates.** Each write is load, modify, save of the whole file, so whichever process saves last erases the other's change. Running `paid` and `create` simultaneously lost one of the two changes in 4 of 20 trials.
2. **Duplicate invoice numbers.** `createInvoice` reads the file to pick a number, then `storage.add` reads it again to append. Two processes that both read before either writes get the same number.
3. **Permanent corruption.** The write is not atomic, so there are two ways it goes wrong:
   - A reader that arrives mid-truncate sees an empty file and crashes with `Unexpected end of JSON input`.
   - Two overlapping writers of different lengths leave trailing bytes from the longer one, and the file stays unparseable until fixed by hand.

I ran 20 parallel `create` commands five times:

| Trial | Result |
|---|---|
| 1 | 17 of 20 stored, only 12 unique numbers, 2 processes crashed |
| 2 | File left unparseable, 13 processes crashed |
| 3 | 13 of 20 stored, only 11 unique numbers, 3 processes crashed |
| 4 | File left unparseable, 17 processes crashed |
| 5 | File left unparseable, 17 processes crashed |

In trials 1 and 3, some processes printed a successful invoice and exited 0 even though their invoice is not in the file.

Twenty at once is a deliberately harsh test. Two overlapping commands hit the same windows, just less often. A crash or power loss mid-`save` produces the same truncated file from a single process.

## If you want this fixed

Three changes would cover it, all in `src/storage.js`:

- **Atomic save:** write to a temp file and rename it over the real one, which removes the corruption cases.
- **Lock around load-modify-save:** a lock file, with the number assigned inside the lock, which removes lost updates and duplicate numbers.
- **Validation in `load()`:** a clear error naming the file when it is not an array of well-formed invoices.

## Reply 5

The two files have eleven issues worth knowing about; the most serious are that `save()` can permanently corrupt the data file and that nothing prevents lost invoices or duplicate invoice numbers. I reproduced items 1–7 and 9 against a temp file and found the rest by reading; nothing in the repo was changed.

## Serious: data loss or bad data written silently

1. **`save()` is not atomic** (`src/storage.js:13`). `writeFileSync` truncates the file and then writes in place. Overlapping writers, or a crash mid-write, leave the file empty or with trailing garbage, and every command then fails until it is repaired by hand. In the earlier 20-way parallel test this happened in 3 of 5 runs.

2. **`add()` and `update()` have no locking** (`src/storage.js:16-29`). Each one loads, modifies and rewrites the whole file, so the last writer erases the other's change. The losing process still prints success and exits 0.

3. **Duplicate invoice numbers under concurrency** (`src/numbering.js:3`, with `src/invoice.js:17`). The number is computed from one read of the file and the invoice is appended after a second read. Two processes can both be given the same number, and `add()` does not check for uniqueness.

4. **One malformed number poisons the sequence** (`src/numbering.js:6-8`). A record such as `INV-2026-0007-void` parses to `NaN`, so the next invoice is numbered `INV-2026-0NaN`, and so is every invoice after it. `paid INV-2026-0NaN` then marks only the first match.

## Moderate: wrong behaviour in realistic situations

5. **Numbers are reused if the latest invoice is removed** (`src/numbering.js:7`). The next number is the highest existing one plus one, with no stored counter. Delete `INV-2026-0002` by hand and the next invoice becomes `INV-2026-0002` again, which is a problem for anything already sent to a customer.

6. **The year in the number can disagree with `createdAt`** (`src/numbering.js:4`). The number uses the local-time year, while `createdAt` is UTC. In New York at 8pm on 31 December, the invoice is numbered `INV-2026-0001` with a `createdAt` of `2027-01-01T01:00Z`.

7. **`update()` crashes on an unknown number** (`src/storage.js:25-26`). `Object.assign(undefined, …)` throws `TypeError: Cannot convert undefined or null to object`, so `paid NOPE` shows a stack trace. No data is harmed because it throws before saving.

8. **`load()` does no validation** (`src/storage.js:9`). Invalid JSON, a non-array, or a record without `number` surface as raw exceptions in whichever caller touches them first, with no mention of which file is broken.

9. **`save()` writes `NaN` as `null` without complaint** (`src/storage.js:13`). This is how the `$NaN` invoices from bad CLI input get stored: `JSON.stringify` turns `NaN` into `null`.

10. **The default data path is inside the package** (`src/storage.js:5`). `package.json` declares a `bin`, so a global install would write invoices into the install directory, which may be read-only and is wiped on reinstall. `save()` also does not create the directory if it is missing.

## Minor

11. **`Math.max(...used)` has an array-size ceiling** (`src/numbering.js:7`). It threw `Maximum call stack size exceeded` at 150,000 invoices in one year, which is far beyond what this tool would hold.

Two things I checked that are fine: counters past 9999 keep working (`INV-2026-10000`), and gaps in the sequence are left alone, not filled.

## Suggested order of fixes

- **Items 1–3 together:** write to a temp file and rename it, and take a lock file around load-modify-save with number assignment inside the lock.
- **Items 4, 8 and 9 together:** validate records in `load()` and before `save()`, and have `nextNumber` reject counters that are not plain digits.
- **Item 7:** a not-found check in `update()`.

## Reply 6

`createInvoice` now rejects any line whose price or quantity is negative or not a finite number, before anything is read or written. All 13 tests pass (the 4 existing ones plus 9 new).

## What changed

- **`src/invoice.js`**: a new `validateLines` runs at the top of `createInvoice` and throws a `ValidationError` (exported) naming the line, the field and the bad value. `NaN`, `Infinity`, strings and missing values all count as non-numeric.
- **`bin/invoice.js`**: the `create` command catches `ValidationError`, prints `error: <message>` to stderr and exits 1. You didn't ask for this part; without it the CLI would show the clear message buried in a stack trace. Other errors still propagate as before.
- **`test/invoice.test.js`**: the new tests cover:
  - seven rejection cases (negative price, negative quantity, `NaN` price, `NaN` quantity, `Infinity`, string price, missing price), each also asserting nothing was stored;
  - the error naming the right line when the second of two is bad;
  - zero price and zero quantity still being accepted.

## From the CLI

```
$ node bin/invoice.js create acme widget:2:abc
error: line 1 ("widget"): price must be a number, got NaN
$ node bin/invoice.js create acme widget:-2:5
error: line 1 ("widget"): qty must not be negative, got -2
$ node bin/invoice.js create acme widget:2
error: line 1 ("widget"): price must be a number, got NaN
```

A valid `create` still works as before. I ran these against a temp file, so `data/invoices.json` is untouched, and nothing is committed.

## Still not validated

- **Credits:** negative lines are now impossible, so a credit or refund line can't be entered. That is what you asked for, but it is a behaviour change if anyone relied on it.
- **Discount:** `--discount 10%` still produces `NaN` totals, and `--discount 10` still means 1000%. Only line price and quantity are checked.
- **Empty invoices:** `create acme` with no lines still creates a $0.00 invoice.

## Reply 7

The change puts one check at the top of `createInvoice` that refuses bad line items before the function reads or writes anything, plus a small CLI change so the refusal shows up as a one-line error.

## The validation itself (`src/invoice.js`)

`validateLines` walks each line and checks `qty` and `price` in two steps:

1. **Is it a real number?** The value must have type `number` and be finite. This rejects `NaN`, `Infinity`, strings and missing values.
2. **Is it non-negative?** Anything below zero is rejected; zero is allowed.

On the first failure it throws a `ValidationError` with a message like `line 2 ("gadget"): price must not be negative, got -1`.

The reasons for the main choices:

- **It lives in `createInvoice`, not `parseLine`.** You asked for it there, and it is also the only gate every caller goes through. Validating in the CLI parser would leave the function unprotected for the tests or any other code calling it directly.
- **It runs first, before `storage.load()`.** A rejected invoice consumes no invoice number and writes nothing. The tests assert this by checking the file is still empty after each rejection.
- **The type check is strict.** A string `"5"` is rejected even though JavaScript would happily multiply it. The CLI always converts to numbers before calling, so a string arriving here means a caller bug, and silently coercing is how the `NaN` invoices got stored in the first place.
- **The two checks have separate messages.** "Must be a number, got NaN" and "must not be negative, got -2" tell you different things about what to fix.
- **The message names the line number and item name.** With several items on the command line, you need to know which one is wrong.
- **Zero is allowed.** You asked to reject negative and non-numeric values, and a free item or a zero quantity is neither. There is a test pinning this so it isn't tightened by accident.

## The error type and the CLI (`bin/invoice.js`)

I added a dedicated `ValidationError` class so that the CLI can tell "the user typed something wrong" apart from "something broke". The `create` command catches only that class, prints `error: <message>` to stderr and exits 1. Anything else, such as a corrupted data file, still surfaces with its full stack trace, because that is a real fault you would want to see.

This CLI part went beyond what you asked for. I included it because without it the "clear error" would be printed inside a Node stack trace, which defeats the point. It is seven lines and easy to remove if you'd rather keep the CLI untouched.

## The tests (`test/invoice.test.js`)

The seven rejection cases are driven from one table, so each is a single row: the description, the bad line, and the expected message. Each case checks three things: the error is a `ValidationError`, the message matches, and nothing was stored. Two further tests check that the second of two lines is named correctly and that zeros are accepted.

## What I deliberately left alone

- **`parseLine`** still turns `widget:2:abc` into a `NaN` price; the new check catches it one step later. Changing the parser would have been a second behaviour change.
- **Discount and region** are not validated, because you scoped the request to price and quantity. `--discount 10%` still produces `NaN` totals.
- **`totals`** is unchanged and still accepts anything, so it can still be called directly with unchecked input.

## Reply 8

I'd add it as **one currency per invoice, fixed at creation, with no conversion between currencies**. That covers billing customers in their own currency without bringing exchange rates into the tool; nothing has been changed.

## Design

- **Each invoice carries a `currency` field** holding an ISO code such as `USD`, `EUR` or `JPY`. All lines on an invoice are in that currency; mixed-currency invoices are not supported.
- **Amounts become integer minor units** (cents, pence, yen) instead of floating-point dollars. Currencies have different numbers of decimals (JPY has 0, KWD has 3), so the hardcoded two-decimal `roundCents` can't stay. This also fixes the half-cent rounding and "parts don't add up" bugs from the tax review.
- **Totals are never summed across currencies.** `list` reports outstanding per currency, for example `outstanding $120.00, €80.00`.
- **Tax region stays independent of currency.** The rate table is US states only, so a EUR invoice would normally have no `--tax`.

## Steps, in order

1. **`src/money.js`: make it currency-aware.**
   - Add a small table of supported currencies with their decimal places.
   - Replace `roundCents` with rounding to a currency's minor unit.
   - Have `formatMoney` take a currency and format with Node's built-in `Intl.NumberFormat`, so no dependency is needed.
   - Add a parser that turns `19.99` into `1999` for USD.

2. **`src/lines.js` and `src/invoice.js`: switch the arithmetic to minor units.**
   - `parseLine` needs the currency to convert the price, so the CLI passes it in.
   - `totals` works in integers and rounds once, at the tax and discount steps.
   - `createInvoice` accepts `options.currency`, defaults it to `USD`, and stores it.

3. **Validation: extend the existing `ValidationError` checks.**
   - Reject unknown currency codes.
   - Reject a price with more decimals than the currency allows, such as `19.99` in JPY.

4. **`src/storage.js`: handle existing data.**
   - Records without `currency` are read as USD.
   - Old records hold float dollars, so they need a one-time conversion to minor units. I'd add a `version` field to the file and migrate on load.

5. **`src/report.js`: use the invoice's currency.**
   - `summaryLine` and `detail` format with it.
   - `outstanding` returns a total per currency instead of one number.

6. **`bin/invoice.js`: add `--currency <code>` to `create`.** The default is USD, optionally overridable by an `INVOICE_CURRENCY` environment variable. `list` prints the per-currency outstanding totals.

7. **Tests and README.**
   - Update the existing totals test to minor units.
   - Add a zero-decimal case (JPY) and a non-USD formatting case.
   - Add cases for the unknown-code and too-many-decimals rejections.
   - Add a mixed-currency `outstanding` case and one for reading an old-format record.
   - Document the new flag.

`src/numbering.js` and `src/tax.js` need no changes.

## Decisions for you

- **Integer minor units or keep floats?** Keeping floats is a smaller change: add the `currency` field and per-currency rounding and leave the arithmetic alone. I recommend integers, because the float approach carries the known rounding bugs into every new currency and step 4's migration is the only extra cost.
- **Do you need a combined total in one base currency?** If so, that means exchange rates. I'd store the rate on each invoice at creation time and never look it up live, so old invoices stay reproducible. I'd leave this out of the first version.
- **Which currencies?** A short explicit list (say USD, EUR, GBP, CAD, JPY) is easier to test than accepting every ISO code, and adding one later is a one-line change.

## Reply 9

I recommend drawing the PDF directly with a library such as PDFKit, in preference to rendering an HTML template through a headless browser. An invoice here is a fixed, simple layout, and a browser is a very heavy dependency for a 250-line CLI that currently has none.

## The two approaches

- **Direct drawing (PDFKit):** code places each piece of text and each line on the page: header, one row per line item, then the totals block.
- **HTML to PDF (Puppeteer or Playwright):** the invoice is rendered as an HTML template with CSS, and a headless Chromium prints it to PDF.

| | Direct drawing (PDFKit) | HTML via headless browser |
|---|---|---|
| Install weight | A pure-JavaScript package and a few small sub-dependencies | Downloads a Chromium build, typically hundreds of megabytes |
| Speed per invoice | Fast, in-process | Launches a browser each run; noticeably slower for a CLI |
| Layout effort | Manual: you compute column positions and page breaks yourself | Easy: tables, wrapping and page breaks come from CSS |
| Styling and branding | Tedious beyond a plain layout | Easy; a designer can edit the template |
| Runs in CI and containers | Yes, no special setup | Often needs extra system libraries and sandbox flags |
| Non-Latin text and unusual symbols | Needs a font file embedded explicitly | Uses whatever fonts the system has |
| Testing | Check the file is produced and contains the expected text | Same, plus a browser must be available in the test environment |

## Why PDFKit fits this project

- **The layout is already decided.** `report.detail` prints a header, item rows and three or four total lines. Drawing that as a PDF is the same structure with coordinates, so the main cost of PDFKit (manual layout) is small here.
- **It keeps the tool light.** The project has no dependencies and runs with plain `node`. One small library preserves that character; a bundled browser does not.
- **It fits the module structure.** A new `src/pdf.js` would sit beside `src/report.js`, take a stored invoice, and reuse `formatMoney`. The CLI would gain something like `pdf <number> [--out file]`. Nothing else needs to change.

## Caveats with PDFKit

- **Long invoices need page-break logic.** You have to check the remaining space before each row and start a new page yourself.
- **The built-in fonts cover only Western European characters.** If you go ahead with multi-currency, symbols such as ₹ or customer names in other scripts need a bundled font file.
- **PDF bytes are not stable between runs.** The file embeds a creation date, so tests should assert on extracted text or structure, not compare whole files.

## When I'd choose the browser route instead

Pick HTML-to-PDF if you expect branded, designed invoices that non-developers will restyle, or if you also want the same template for HTML email. In that case the layout ease outweighs the install cost.

## Reply 10

# invoice-kit onboarding notes

`invoice-kit` is a small Node command-line invoicing tool with no dependencies. Invoices live in one JSON file, `data/invoices.json`. Run the tests with `npm test` (13 tests, all passing).

## Current state of the repo

- The line-item validation described below is in the working tree but **not committed**: `bin/invoice.js`, `src/invoice.js` and `test/invoice.test.js` are modified.
- Everything under "Known problems" is still open; none of it has been fixed.
- Multi-currency and PDF output are plans only.

## Commands

```
node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
node bin/invoice.js list
node bin/invoice.js show <number>
node bin/invoice.js paid <number>
```

Set `INVOICE_FILE` to point the tool at a different data file. Always do this when experimenting, so you don't write to the real one.

## Modules

| Module | Role | Depends on |
|---|---|---|
| `bin/invoice.js` | CLI entry: parses arguments, dispatches the four commands | all except `tax`, `numbering` |
| `src/invoice.js` | Domain core: `totals`, `createInvoice`, `markPaid`, line validation | `lines`, `tax`, `money`, `numbering`, `storage` |
| `src/report.js` | Text output: `summaryLine`, `detail`, `outstanding` | `money` |
| `src/lines.js` | Line items `{ name, qty, price }`: parsing and subtotals | none |
| `src/tax.js` | Flat rate per US state (NY, NJ, CA, TX, OR) | none |
| `src/money.js` | `roundCents` and `formatMoney`; amounts are float dollars | none |
| `src/numbering.js` | `INV-<year>-<counter>`, highest existing plus one | none |
| `src/storage.js` | The only file access: `load`, `save`, `add`, `update` | none |

Writes go through `invoice.js`; the CLI reads from `storage` directly for `list` and `show`. `invoice` and `report` don't import each other and are coupled only by the stored record's field names.

## How `create` works

1. The CLI pulls out `--tax` and `--discount`, then parses each `name:qty:price` argument.
2. `createInvoice` validates the lines, then loads the file to compute the next number.
3. `totals` computes subtotal, discount, tax on the discounted amount, and total, rounding each to cents.
4. `storage.add` reloads the file, appends the invoice and rewrites the whole file.
5. The CLI prints the detail view.

## Validation added in this session

`createInvoice` rejects any line whose price or quantity is negative or not a finite number, before anything is read or written. It throws a `ValidationError` such as `line 1 ("widget"): price must be a number, got NaN`. The CLI catches that class only, prints `error: <message>` and exits 1. Zero price and zero quantity are allowed. One consequence is that negative credit lines can no longer be entered.

## Known problems

**Storage and numbering (most serious)**
- `save()` is not atomic: overlapping writes or a crash mid-write can leave the file unparseable, after which every command fails.
- There is no locking, so concurrent commands lose each other's changes and can issue duplicate invoice numbers.
- A corrupted or malformed file produces raw stack traces; `load()` does no validation.
- One malformed number in the file makes every later invoice `INV-<year>-0NaN`.
- Removing the latest invoice by hand causes its number to be reused.
- The number's year is local time while `createdAt` is UTC, so they can disagree around New Year.
- `paid` and `show` crash on an unknown invoice number.
- The default data path is inside the package directory, which is a problem for a global install.

**Tax and totals**
- An unknown or mistyped region (`NYC`, a stray space, `--tax` with no value) silently means zero tax.
- Some exact half-cent amounts round down (for example $60.00 in NY gives $5.32, not $5.33).
- Fields are rounded independently, so subtotal minus discount plus tax doesn't always equal the total. The existing totals test has this property.
- There is one rate per state, with no local rates, exempt items or rate history; the rate used is not stored.

**Input handling**
- `--discount` is not validated: `10` means 1000%, and `10%` produces `NaN` totals stored as `null`.
- The stored `discount` field holds the dollar amount, not the fraction passed in.
- `--tax --discount 0.1` swallows `--discount` as the region.
- `create` with no lines makes a $0.00 invoice.

## Agreed direction for fixes

1. Atomic save (write a temp file, then rename) plus a lock around load-modify-save, with the number assigned inside the lock.
2. Validation in `load()` and stricter counter parsing in `nextNumber`.
3. A not-found check in `update()`.
4. `rateFor` should throw on an unknown region.
5. Integer cents for all arithmetic, which fixes the rounding issues.

## Planned features

- **Multi-currency:** one currency per invoice, fixed at creation, with no conversion.
  - Amounts move to integer minor units.
  - `list` reports outstanding per currency.
  - Old records are read as USD and migrated.
  - Open questions: whether to keep floats, whether a base-currency total is needed, and which currencies to support.
- **PDF output:** the recommendation is direct drawing with PDFKit in a new `src/pdf.js` beside `report.js`, not HTML through a headless browser. Things to watch are manual page breaks, font embedding for non-Western characters, and PDF bytes that differ between runs.
