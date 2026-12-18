## Reply 1

`invoice-kit` is a small Node CLI for invoicing (about 200 lines, no dependencies) that stores invoices in a single JSON file.

**Modules**

- `bin/invoice.js`: the CLI entry point. It parses `create | list | show | paid` and the `--tax` / `--discount` options, then delegates to the `src` modules.
- `src/invoice.js`: the core module. `totals` computes subtotal, discount, tax and total (discount applied before tax); `createInvoice` builds and persists an invoice; `markPaid` flags one as paid.
- `src/lines.js`: line items. It parses `name:qty:price` strings into `{ name, qty, price }` and computes line totals and the subtotal.
- `src/tax.js`: a table of sales tax rates by region (NY, NJ, CA, TX, OR). Unknown or missing regions get a rate of 0.
- `src/money.js`: `roundCents` and `formatMoney`. Amounts are plain dollar floats, rounded only when totals are produced.
- `src/numbering.js`: generates the next `INV-<year>-<nnnn>` number, with the counter restarting each year.
- `src/storage.js`: `load`, `save`, `add` and `update` on the JSON file. The path is `data/invoices.json` unless `INVOICE_FILE` overrides it.
- `src/report.js`: text output for the CLI: a one-line summary, a detailed invoice view, and the outstanding (unpaid) total.
- `test/invoice.test.js`: four `node:test` tests covering totals, line parsing, numbering, and a create-then-mark-paid round trip against a temp file.

**Dependencies**

```
bin/invoice.js ──> lines, invoice, storage, report, money
src/invoice.js ──> lines, tax, money, numbering, storage
src/report.js  ──> money
lines, tax, money, numbering, storage ──> nothing internal (storage uses node:fs, node:path)
```

`invoice.js` is the only module that combines the others. The five leaf modules are independent of each other, and there are no cycles.

## Reply 2

Traced from the code (not executed), assuming `data/invoices.json` is still empty:

1. **Argument parsing (`bin/invoice.js`)**: `command` is `create` and `args` is `['acme', 'widget:2:19.99', '--tax', 'NY']`.
2. **`option('tax')`**: finds `--tax`, splices it and its value out of `args`, and returns `'NY'`.
3. **`option('discount')`**: finds nothing and returns `undefined`, so `discount` becomes `0`.
4. **Destructuring**: `customer` is `'acme'` and `lines` is `['widget:2:19.99']`.
5. **`parseLine('widget:2:19.99')`**: splits on `:` and returns `{ name: 'widget', qty: 2, price: 19.99 }`.
6. **`createInvoice('acme', [line], { region: 'NY', discount: 0 })`** does the main work:
   - **`storage.load()`** reads the JSON file and returns `[]`.
   - **`nextNumber([])`** finds no 2026 invoices, so it returns `INV-2026-0001`.
   - **`totals(lines, options)`** computes the amounts:
     - `subtotal(lines)` calls `lineTotal` and gets 19.99 × 2 = 39.98.
     - The discounted amount is 39.98 × (1 − 0) = 39.98.
     - `taxOn(39.98, 'NY')` calls `rateFor('NY')`, which returns 0.08875, giving 3.548225.
     - `roundCents` on each value gives `{ subtotal: 39.98, discount: 0, tax: 3.55, total: 43.53 }`.
   - **The invoice object** is assembled with number, customer, lines, region `'NY'`, `createdAt`, `paid: false`, and the totals spread in. The spread overwrites `discount`, so the stored value is the dollar amount, not the fraction.
   - **`storage.add(invoice)`** calls `load()` again, pushes the invoice, writes the file with `save()`, and returns the invoice.
7. **`detail(invoice)`**: formats the invoice using `formatMoney`, skipping the discount row because it is 0, and `console.log` prints it:

```
INV-2026-0001 for acme
    2 x widget                 $39.98
  subtotal $39.98
  tax      $3.55
  total    $43.53
```

## Reply 3

**How it's calculated**

- `rateFor(region)` in `src/tax.js` uppercases the region and looks it up in a hardcoded table (NY 8.875%, NJ 6.625%, CA 7.25%, TX 6.25%, OR 0%). A missing or unknown region returns 0.
- `taxOn(amount, region)` is just `amount × rate`.
- `totals` in `src/invoice.js` applies tax to the discounted subtotal for the whole invoice, then rounds subtotal, discount, tax and total separately with `roundCents`.

**What it gets wrong**

- **Unknown regions silently get 0% tax.** A typo such as `--tax NYC`, a full name like `--tax "New York"`, or a `--tax` with no value produces an untaxed invoice with no warning.
- **Displayed figures may not add up.** The total is rounded from unrounded parts, not summed from the rounded ones. The repo's own test shows it: subtotal 39.98 − discount 4.00 + tax 3.19 = 39.17, but the total is 39.18.
- **Half-cent rounding is unreliable.** Amounts are binary floats, and the `Number.EPSILON` nudge in `roundCents` only helps for values near 1, so a tax landing on exactly half a cent can round either way.
- **The discount is not validated.** `--discount 10` (meaning 10% but read as 1000%) gives negative tax and a negative total, and `--discount abc` makes every total `NaN`.

**What it ignores**

- **Local taxes are inconsistent.** The NY figure is New York City's combined rate, while CA and TX are state base rates without local add-ons. There is no city or county handling at all.
- **Only five states are covered.** Everything else falls into the silent 0% case.
- **Everything is taxed alike.** There are no exempt items, exempt customers or per-line rates.
- **The rate isn't stored on the invoice.** Only the region and tax amount are saved, so you can't later see which rate was applied if the table changes.

## Reply 4

Neither case is handled: `src/storage.js` has no error handling, no locking and no atomic writes. This is from reading the code; I haven't run anything.

**Corrupted file**

- **Invalid JSON or an empty file:** `JSON.parse` in `load()` throws, and since every command calls `load()`, all of `create`, `list`, `show` and `paid` crash with a stack trace. The file is not overwritten, so whatever is in it stays recoverable by hand.
- **Valid JSON of the wrong shape** (for example `{}` or `null`): it crashes later with a confusing `TypeError` such as `invoices.forEach is not a function`.
- **Entries missing fields:** an entry without `number` crashes `create`, while an entry without `total` prints `$NaN` in `list` and makes the outstanding total `NaN`.
- **Missing file:** this is the one handled case; `load()` returns `[]`.

`save()` can itself cause the corruption. `writeFileSync` truncates the file and then writes it in place, so a crash or kill mid-write leaves an empty or partial file, and there is no backup.

**Two processes at once**

- **Lost updates:** each write is load, modify, then save the whole file. If two processes overlap, the last writer wins and the other's invoice or `paid` flag silently disappears.
- **Duplicate invoice numbers:** `createInvoice` picks the number from one `load()` and then `add()` loads again. Two concurrent creates can both pick the same number, and if both are saved, `show` and `paid` only ever reach the first.
- **Torn reads:** a process reading while another is between truncate and write sees an empty or partial file and crashes with the parse error above. That is transient; the next run works.

## Reply 5

Found by reading the code, not by running it; the first two are the concurrency and corruption problems from the previous answer.

1. **Lost writes and duplicate numbers under concurrency** (`storage.js` `add`/`update`, `numbering.js`). Nothing locks the load-modify-save cycle, and the number is chosen in a separate read from the write. Two overlapping runs can drop an invoice or issue the same number twice, and `add` does not reject a number that already exists.

2. **Non-atomic save** (`storage.js` `save`). `writeFileSync` truncates the file and rewrites it in place, so a crash mid-write leaves an empty or partial file with no backup. After that every command fails in `load()`.

3. **One malformed number poisons numbering for the year** (`numbering.js`). A suffix that isn't numeric, such as a hand-edited `INV-2026-0007-void`, parses to `NaN`, and `Math.max` then returns `NaN`. Every later invoice that year gets the number `INV-2026-0NaN`, all duplicates. An entry with no `number` field throws instead.

4. **`update` crashes on an unknown number** (`storage.js`). `find` returns `undefined` and `Object.assign(undefined, …)` throws a `TypeError`. So `paid` with a mistyped number prints a stack trace, not a "not found" message; the file is not modified.

5. **`load` does no validation** (`storage.js`). Invalid JSON, or valid JSON that isn't an array of invoices, surfaces as a raw exception somewhere downstream.

6. **The year comes from local time** (`numbering.js`). `getFullYear()` is local while `createdAt` is UTC, so around New Year an invoice's number and its timestamp can disagree on the year.

7. **Minor risks**
   - `save` throws `ENOENT` if the target directory doesn't exist, for example with a bad `INVOICE_FILE`.
   - `FILE` is fixed when the module is first loaded, so setting `INVOICE_FILE` after that has no effect.
   - Numbering uses highest-plus-one, so if the highest invoice is removed by hand its number is reused.
   - Past 9999 the number grows to five digits, which breaks text sorting.

## Reply 6

`createInvoice` now rejects any line whose price or quantity is negative or not a finite number, before anything is read or written. All 7 tests pass (the 4 existing plus 3 new).

- **Validation** (`src/invoice.js`): a new `validateLines` runs first in `createInvoice` and throws errors like `Line 1 (widget): price must not be negative, got -3` or `Line 2 (gadget): price must be a number, got null`.
- **Tests** (`test/invoice.test.js`): they cover negative, `NaN`, string and `Infinity` values for both fields, that the error names the right line, that nothing is stored on rejection, and that zero is still accepted.

- **Zero is allowed:** I allowed zero price and quantity, since you only asked to reject negatives; free or placeholder lines still work.
- **CLI shows a stack trace:** I ran `create acme widget:2:-3` and the error message appears, but as an uncaught exception with a stack trace under it. Printing just the message and exiting with a non-zero code needs a small `try/catch` in `bin/invoice.js`, which I left alone as outside what you asked for.
- **Empty quantity defaults to 1:** `parseLine` turns an empty quantity (`widget::5`) into 1, so that case passes validation.

Nothing is committed.

## Reply 7

The change adds a `validateLines` helper in `src/invoice.js`, called as the first statement of `createInvoice`. It checks `price` and `qty` on every line and throws if either is not a finite number or is negative.

- **Validation lives in `createInvoice`, not in `parseLine` or the CLI.** That is where you asked for it, and it is the single entry point for creating invoices, so it also protects callers that bypass the CLI parser, as the tests do.
- **It runs before anything else.** The check happens before the invoice number is generated or storage is touched, so a rejected invoice writes nothing to the file. A test asserts storage is still empty after the rejections.
- **The type check is strict.** It requires `typeof value === 'number'` and `Number.isFinite`, so `NaN` (what `parseLine` produces from `abc`), `Infinity` and numeric strings like `'5'` are all rejected. I chose not to coerce strings, because the rest of the code does arithmetic on these values and assumes real numbers.
- **There are two separate messages.** "Must be a number" and "must not be negative" are different mistakes, and each message names the line position, item name, field and offending value, so the user can tell which argument to fix.
- **It fails on the first bad line.** Throwing immediately is simpler than collecting all errors, and it fits a CLI where you fix the argument and rerun.
- **Zero is allowed.** You asked to reject negatives only, and zero-price or zero-quantity lines are plausible for free items.
- **Nothing else changed.** `totals`, `parseLine` and the CLI are untouched, which is why the CLI still shows the error with a stack trace.

The tests mirror those choices: each rejection case for both fields, the line position in the message, nothing stored on failure, and zero still accepted.

## Reply 8

I'd give each invoice exactly one currency and never mix currencies inside an invoice. That keeps the change small, and the only place currencies meet is the outstanding total.

1. **Data model:** add a `currency` field (ISO code such as `USD`, `EUR`, `JPY`) to each invoice, set at creation and never changed. Existing invoices without the field are treated as `USD` on load, so no file migration is needed.

2. **Money (`src/money.js`):** make `roundCents` and `formatMoney` take a currency. Rounding has to use the currency's decimal places (2 for USD, 0 for JPY, 3 for KWD), and formatting can use the built-in `Intl.NumberFormat`, which needs no dependency.

3. **Invoice (`src/invoice.js`):** `createInvoice` and `totals` accept `options.currency`, validate it against a supported list, and pass it to the rounding calls. This belongs alongside the existing line validation.

4. **CLI (`bin/invoice.js`):** add a `--currency <code>` option to `create`, defaulting to `USD` or to an `INVOICE_CURRENCY` environment variable.

5. **Reports (`src/report.js`):** `summaryLine` and `detail` format with the invoice's own currency. `outstanding` returns one total per currency, and `list` prints one line for each, because summing across currencies would be wrong.

6. **Tests:** cover a zero-decimal currency, an unknown code being rejected, old invoices defaulting to USD, and outstanding grouped by currency.

**Decisions for you**

- **Conversion:** I'd leave exchange rates out. A single converted outstanding total needs a rate source and a rate date stored on each invoice, which is a much bigger feature. Say if you need it.
- **Tax:** the tax table is US states only, so a EUR invoice with `--tax NY` makes little sense. The cheap option is to leave tax independent of currency; the more correct one is to restrict tax regions to matching currencies.
- **Integer minor units:** amounts are floats today, and more currencies make the rounding problems from the tax review more visible. Switching to integer minor units fixes that properly but touches every module, so I'd do it as a separate step first, or not at all for now.

## Reply 9

I recommend drawing the PDF directly with a library such as `pdfkit`, not rendering HTML through a headless browser.

| | PDF library (`pdfkit`) | HTML template + headless browser (Puppeteer) |
|---|---|---|
| How it works | Code places text and lines on the page | Build an HTML/CSS invoice, have Chromium print it to PDF |
| Install cost | One small pure-JS dependency | Downloads a Chromium build of a few hundred MB |
| Speed | Near-instant, in-process | Launches a browser for each run |
| Layout effort | Manual positioning; tables are tedious | CSS does the layout; easy to restyle |
| Fits where | Simple, fixed layouts | Rich or branded designs, or reuse of an existing HTML view |

**Why `pdfkit` here**

- **The layout is simple.** An invoice here is a header, a few line rows and four totals, which is the same structure `detail()` in `src/report.js` already prints as text. Manual positioning costs little for that.
- **The project is tiny and has no dependencies.** A headless browser would outweigh everything else in the project and make a quick CLI command slow and fragile in CI or containers.
- **It slots in cleanly.** It would be a new `src/pdf.js` that takes an invoice and writes a file, plus a `pdf <number>` command in the CLI, with no changes to existing modules.

**When I'd pick the other way:** if you want logos, custom branding or designs that non-developers edit, or if you later add an HTML invoice view anyway, the HTML route becomes worth its weight.

One catch with `pdfkit`: its built-in fonts cover only basic Latin characters, so if you go ahead with multi-currency, symbols such as ₹ or non-Latin customer names need a bundled font file.

## Reply 10

# invoice-kit onboarding notes

**What it is:** a small Node CLI for invoicing, about 230 lines with no dependencies. Invoices live in one JSON file, `data/invoices.json`, or wherever `INVOICE_FILE` points.

```
node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
node bin/invoice.js list | show <number> | paid <number>
npm test
```

## Modules

- `bin/invoice.js`: the CLI; parses arguments and delegates.
- `src/invoice.js`: the core module and the only one that combines the others. It holds `totals`, `createInvoice` and `markPaid`.
- `src/lines.js`: parses `name:qty:price` and computes the subtotal.
- `src/tax.js`: hardcoded rates for NY, NJ, CA, TX and OR.
- `src/money.js`: `roundCents` and `formatMoney`; amounts are dollar floats.
- `src/numbering.js`: issues `INV-<year>-<nnnn>` numbers, restarting each year.
- `src/storage.js`: load, save, add and update on the JSON file.
- `src/report.js`: text output and the outstanding total.

## How a `create` flows

The CLI parses options and lines, then `createInvoice` validates the lines, picks the next number, computes totals (discount first, then tax, each figure rounded separately), saves the invoice and prints the detail view.

## Uncommitted change

`createInvoice` now rejects a negative or non-numeric price or quantity with an error naming the line, before anything is written. Zero is allowed. All 7 tests pass. The change is in `src/invoice.js` and `test/invoice.test.js` and is not committed.

## Known problems, none fixed yet

- **Storage**
  - There is no locking, so concurrent runs can lose invoices or issue duplicate numbers.
  - Saves are not atomic, so a crash mid-write can leave the file empty or partial.
  - A corrupt file crashes every command.
  - `paid` with an unknown number crashes with a `TypeError`.
- **Numbering**
  - One malformed number in the file makes every later number that year `INV-<year>-0NaN`.
  - The year comes from local time while `createdAt` is UTC.
- **Tax**
  - Unknown or mistyped regions silently get 0%.
  - The NY rate is New York City's combined rate, while the others are state base rates.
  - There are no exemptions or per-line rates.
- **Totals**
  - The displayed subtotal, discount and tax can differ from the total by a cent.
  - Half-cent rounding is unreliable with floats.
  - `--discount` is not validated, so `--discount 10` gives negative totals.
- **CLI**
  - Errors, including the new validation errors, print as stack traces.
  - The stored `discount` field is the dollar amount, not the fraction passed in.

## Proposals discussed, not started

- **Multi-currency:** one currency per invoice, stored as an ISO code, with old invoices defaulting to USD. Rounding and formatting become currency-aware, and outstanding totals are reported per currency with no conversion. Whether to add exchange rates, tie tax regions to currencies or move to integer minor units is still undecided.
- **PDF output:** the recommendation is `pdfkit` in a new `src/pdf.js` plus a `pdf <number>` command, in preference to a headless browser. Its built-in fonts cover only basic Latin characters, so some currency symbols would need a bundled font.
