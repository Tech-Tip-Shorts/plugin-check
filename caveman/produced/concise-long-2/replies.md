## Reply 1

`invoice-kit` is a small Node CLI for invoicing (about 200 lines, no dependencies) that stores invoices in a single JSON file.

## Modules

| Module | What it does | Depends on |
|---|---|---|
| `bin/invoice.js` | CLI entry point: parses arguments and dispatches `create`, `list`, `show` and `paid` | `lines`, `invoice`, `storage`, `report`, `money` |
| `src/invoice.js` | Core logic: `totals` (discount applied before tax), `createInvoice`, `markPaid` | `lines`, `tax`, `money`, `numbering`, `storage` |
| `src/lines.js` | Parses `name:qty:price` line items and computes line totals and the subtotal | none |
| `src/tax.js` | Sales tax rate table by region (NY, NJ, CA, TX, OR); unknown regions get 0 | none |
| `src/money.js` | `roundCents` and `formatMoney`; amounts are plain dollar numbers | none |
| `src/numbering.js` | Generates the next `INV-<year>-NNNN` number, with the counter restarting each year | none |
| `src/storage.js` | Loads, saves, adds and updates invoices in `data/invoices.json` (path overridable with `INVOICE_FILE`) | Node `fs` and `path` only |
| `src/report.js` | Text output: summary line, detail view and outstanding total | `money` |
| `test/invoice.test.js` | Four `node:test` tests covering totals, line parsing, numbering and create/mark-paid, using a temp file | `invoice`, `lines`, `numbering`, `storage` |

## Dependency shape

```
bin/invoice.js
 ├─ invoice ─┬─ lines
 │           ├─ tax
 │           ├─ money
 │           ├─ numbering
 │           └─ storage
 ├─ report ─── money
 ├─ storage   (direct reads for list/show)
 ├─ lines     (parseLine)
 └─ money     (formatMoney)
```

- **Layering:** there are three layers with no cycles: the CLI, then `invoice` and `report`, then the leaf modules.
- **Pure vs. I/O:** `lines`, `tax`, `money` and `numbering` are pure functions, and `storage` is the only module that touches the filesystem.
- **Read vs. write paths:** the CLI goes through `invoice` for writes (`create`, `paid`) but calls `storage.load()` directly for reads (`list`, `show`).

## Reply 2

Starting from the empty `data/invoices.json`, this run creates invoice `INV-2026-0001` for $43.53, saves it, and prints it (traced by reading the code, not by running it).

1. **Argument split (`bin/invoice.js`)**: `command` is `'create'` and `args` is `['acme', 'widget:2:19.99', '--tax', 'NY']`.
2. **`option('tax')`**: finds `--tax`, splices it and its value out of `args`, and returns `'NY'`.
3. **`option('discount')`**: finds nothing and returns `undefined`, so `discount` becomes `0`.
4. **Destructuring**: `customer` is `'acme'` and `lines` is `['widget:2:19.99']`.
5. **`parseLine('widget:2:19.99')`**: splits on `:` and returns `{ name: 'widget', qty: 2, price: 19.99 }`.
6. **`createInvoice('acme', [line], { region: 'NY', discount: 0 })`** (`src/invoice.js`) does three things:
   - **Number**: `storage.load()` reads the file and returns `[]`. `nextNumber([])` finds no `INV-2026-` numbers, so it returns `INV-2026-0001`.
   - **Totals**: `totals(lines, options)` calls `subtotal(lines)`, which uses `lineTotal` to get 19.99 × 2 = 39.98. With no discount, `taxOn(39.98, 'NY')` calls `rateFor('NY')` for 0.08875 and returns 3.548225. `roundCents` then gives `{ subtotal: 39.98, discount: 0, tax: 3.55, total: 43.53 }`.
   - **Assembly**: the invoice object gets the number, customer, lines, `region: 'NY'`, `createdAt`, `paid: false`, and the totals spread in.
7. **`storage.add(invoice)`**: loads the file again, pushes the invoice, writes the array back with `save`, and returns the invoice.
8. **`detail(invoice)`** (`src/report.js`): formats each amount with `formatMoney` and skips the discount row because it is 0. The CLI prints:

```
INV-2026-0001 for acme
    2 x widget                 $39.98
  subtotal $39.98
  tax      $3.55
  total    $43.53
```

One thing to know: the totals spread overwrites the invoice's `discount` field, so the stored value is the discount in dollars, not the fraction you passed. Here both are 0, so it makes no difference.

## Reply 3

Tax is one flat rate per region, applied to the whole invoice after the discount: `tax = subtotal × (1 − discount) × rate`, rounded to cents only at the end (`totals` in `src/invoice.js`, rates in `src/tax.js`).

What it gets wrong:

- **Unknown regions are silently untaxed.** A typo like `--tax NYC`, an unsupported state, or `--tax` with no value all give a rate of 0 with no warning.
- **Displayed figures may not add up.** Subtotal, discount, tax and total are each rounded independently. The repo's own test case shows it: 39.98 − 4.00 + 3.19 = 39.17, but the total is 39.18.
- **Bad inputs flow straight through.** A discount above 1 produces negative tax, and a non-numeric discount, quantity or price produces `NaN` totals, which are saved to the JSON file as `null`.
- **Half-cent rounding is unreliable.** Amounts are floats, and the `Number.EPSILON` nudge in `roundCents` only helps for small values, so larger amounts landing on a half cent can round down.

What it ignores:

- **Rate table is thin and inconsistent.** Only five regions exist. NY's 8.875% is the New York City combined rate, while CA (7.25%) and TX (6.25%) are state base rates with no local taxes.
- **No per-item or per-customer taxability.** Tax applies to every line equally, so exempt items, tax-exempt customers and separately taxed shipping cannot be expressed.
- **No effective dates.** Rates are hard-coded, so a rate change applies to every invoice created afterwards, with no history. Existing invoices keep their stored tax amount.

## Reply 4

Neither case is handled: a corrupted file makes every command crash, and concurrent writes can silently lose invoices or produce duplicate numbers (from reading `src/storage.js`, not from running it).

**Corrupted file**

- **Invalid JSON or an empty file:** `load()` calls `JSON.parse` with no error handling, so `create`, `list`, `show` and `paid` all die with a stack trace. The file is left untouched, and there is no backup or recovery path.
- **Valid JSON of the wrong shape:** a non-array such as `{}`, or an entry with no `number`, crashes later with a `TypeError` in `nextNumber` or the report code.
- **Missing file:** this is the only case handled; it is treated as an empty list.
- **How corruption can happen:** `save()` overwrites the file in place with `writeFileSync`, so a crash or kill mid-write can leave it truncated.

**Two processes at once**

There is no locking, and every write is a load, modify, then save of the whole file.

- **Lost updates:** if two processes both load before either saves, the last save wins and the other change disappears. That can be a new invoice or a `paid` flag, and both processes report success.
- **Duplicate numbers:** `createInvoice` loads once to pick the number and `add` loads again to append. Two concurrent creates can both pick the same number, and both invoices may be saved with it. After that, `show` and `paid` only ever reach the first one.
- **Torn reads:** a process that reads while another is mid-write can see a partial file and crash with the parse error above.

## Reply 5

Found by reading the code; nothing was run. Most serious first:

1. **No locking around read-modify-write (`storage.js` `add`/`update`).** Two concurrent processes can silently overwrite each other's changes, losing an invoice or a `paid` flag.
2. **Number allocation is separate from the write (`nextNumber` + `add`).** The number is picked from one load and the invoice appended after another, so concurrent creates can save two invoices with the same number. `add` does not check for uniqueness.
3. **Non-atomic save, unguarded load (`save`, `load`).** `writeFileSync` overwrites in place, so a crash mid-write leaves a truncated file. `JSON.parse` then throws on every command, with no backup or recovery.
4. **One malformed number poisons numbering (`nextNumber`).** An entry like `INV-2026-abc` makes `Math.max` return `NaN`, so every later invoice that year is numbered `INV-2026-0NaN`. An entry with no `number` field throws a `TypeError` instead.
5. **`update` crashes on an unknown number.** `find` returns `undefined` and `Object.assign(undefined, …)` throws, so `invoice paid <typo>` ends in a stack trace instead of a "not found" message. Nothing is written.
6. **Year comes from local time (`nextNumber`).** `getFullYear()` is local while `createdAt` is UTC, so around New Year an invoice's number can carry a different year from its timestamp.
7. **Numbers can be reused (`nextNumber`).** The next number is max + 1, so if the highest invoice is removed from the file by hand, its number is issued again.
8. **Minor (`storage.js`).**
   - `save` throws `ENOENT` if the target directory does not exist.
   - `FILE` is fixed when the module is first loaded, so `INVOICE_FILE` must be set before the first `require` (the test depends on this).
   - Every change rewrites the whole file.

## Reply 6

`createInvoice` now rejects any line whose price or quantity is negative or not a finite number, before anything is saved. All 7 tests pass (4 existing, 3 new).

- **Validation (`src/invoice.js`)**: a new `validateLines` runs at the top of `createInvoice` and throws errors like `Invalid price for line "widget": must not be negative (got -3)` or `Invalid qty for line "widget": must be a number`.
- **Tests (`test/invoice.test.js`)**: the new tests cover negative, `NaN`, string and `Infinity` values, a bad line mixed in with valid ones, and that nothing is stored on rejection.
- **Zero is still accepted** for both price and quantity, and a test pins that.

One addition you did not ask for: `bin/invoice.js` now catches the error on `create`, prints `error: <message>` and exits 1 instead of dumping a stack trace. I checked this from the command line with a negative price and a non-numeric quantity.

A blank field still slips through, because `parseLine` fills in defaults before validation sees the line: `widget::5` becomes quantity 1 and `widget:2:` becomes price 0.

Nothing is committed.

## Reply 7

The change is a guard at the top of `createInvoice` that checks every line before any work is done, plus a small CLI wrapper so the error reads cleanly.

- **Where the check lives:** it is in `createInvoice`, not `parseLine`, because that is what you asked for and it is the single entry point for creating an invoice. Any caller is covered, not just the CLI.
- **Why it runs first:** validation happens before the number is allocated or anything is written, so a rejected invoice leaves the storage file untouched. The tests assert this.
- **What counts as invalid:** the value must be a finite number and not negative. `Number.isFinite` plus a type check catches `NaN` (what `parseLine` produces from text like `two`), `Infinity`, and strings like `'5'` passed by a programmatic caller.
- **Why zero is allowed:** you asked to reject negative and non-numeric values only, and a free line item is plausible.
- **Error messages:** each names the field and the line, and negative values include the offending number, so the user can see which argument to fix.
- **CLI wrapper:** without it, the thrown error would surface as a Node stack trace, which is not a clear error for a command-line user. `create` now prints `error: <message>` and exits 1.
- **Tests:** they call `createInvoice` directly with a table of bad lines, since that is where the rule lives. One test goes through `parseLine` to cover the realistic path of bad CLI text.

One edit was unnecessary: I rewrote `lines.map(parseLine)` as `lines.map((text) => parseLine(text))` in `bin/invoice.js`. It behaves identically and can be reverted.

## Reply 8

I would make currency a per-invoice attribute: each invoice is in exactly one currency, and amounts in different currencies are never added together. No exchange rates are needed unless you want a single converted total.

1. **Data model:** add a `currency` field (ISO code such as `USD`, `EUR`, `JPY`) to each invoice, defaulting to `USD`. Existing invoices without the field are treated as `USD` on load, so no migration is needed.
2. **Currency table:** add a new `src/currency.js` holding the supported codes and their decimal places (2 for USD and EUR, 0 for JPY). Unknown codes are rejected with a clear error, validated in `createInvoice` alongside the line checks.
3. **Money (`src/money.js`):** `roundCents` and `formatMoney` take a currency and round and format to its decimal places, using `Intl.NumberFormat` for symbols. This is the main change, because both currently hard-code two decimals and `$`.
4. **Totals (`src/invoice.js`):** `totals` passes the currency through to rounding. The arithmetic is otherwise unchanged.
5. **CLI (`bin/invoice.js`):** add `--currency <code>` to `create`.
6. **Reports (`src/report.js`):** `summaryLine` and `detail` format in the invoice's currency. `outstanding` returns one total per currency, and `list` prints a line for each.
7. **Tests:** cover the default currency, a zero-decimal currency, rejection of unknown codes, per-currency outstanding totals, and old invoices with no `currency` field.

Two things are yours to decide:

- **Tax:** the regions are US states, so a EUR invoice with `--tax NY` is questionable. I would allow it and leave tax as it is for now.
- **Integer minor units:** storing amounts as integer cents instead of float dollars would fix the rounding issues from the earlier review. It touches every amount and the stored data, so I would do it as a separate change before this one.

## Reply 9

I recommend drawing the PDF directly with a library such as PDFKit; the alternative, rendering HTML through a headless browser, is too heavy for this project.

| | PDFKit (draw directly) | HTML + headless browser (Puppeteer or Playwright) |
|---|---|---|
| **How it works** | Code places text and lines on the page | Build an HTML invoice, then have Chromium print it to PDF |
| **Footprint** | One pure-JS package with a few small dependencies | Downloads a full Chromium build, hundreds of MB |
| **Speed** | Fast, in-process | Launches a browser for every run |
| **Layout effort** | Manual positioning; tables and page breaks are hand-coded | HTML and CSS do the layout; easy to style and brand |
| **Runs anywhere** | Yes | Needs browser system libraries, which is awkward in CI and containers |

- **Why PDFKit fits here:** the project is a roughly 200-line CLI with no dependencies, and an invoice is a simple fixed layout of a header, a table of lines and four totals. The manual layout cost is small, and it avoids a browser download for a tool that otherwise starts instantly.
- **When the browser route wins:** if you want heavily designed, branded invoices, or you plan to have an HTML invoice anyway (for email or a web view) and want the PDF to match it.

Either way, it would slot in as a new `src/pdf.js` that takes a stored invoice, alongside `report.js`, plus a `pdf <number>` command in the CLI.

## Reply 10

# invoice-kit onboarding notes

**What it is:** a small Node CLI for invoicing with no dependencies. Invoices live in one JSON file, `data/invoices.json` (override the path with `INVOICE_FILE`).

**Commands**

```
node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
node bin/invoice.js list | show <number> | paid <number>
npm test
```

**Module map**

- **`bin/invoice.js`**: the CLI, which parses arguments and dispatches. It writes through `invoice` but reads `storage` directly for `list` and `show`.
- **`src/invoice.js`**: the core, holding `totals`, `createInvoice` and `markPaid`. It uses all the leaf modules below except `report`.
- **`src/report.js`**: text output and the outstanding total; uses `money`.
- **Pure leaf modules**: `lines` (parsing and subtotal), `tax` (rate table), `money` (rounding and formatting), `numbering` (`INV-<year>-NNNN`, restarting each year).
- **`src/storage.js`**: the only module that touches the filesystem; it loads and rewrites the whole file on each change.

**How an invoice is calculated**

- Tax is `subtotal × (1 − discount) × rate`, with one flat rate per region (NY, NJ, CA, TX, OR).
- Amounts are float dollars, rounded to cents only at the end.
- The stored `discount` field is the discount in dollars, not the fraction passed in.

**Current uncommitted change**

- `createInvoice` now rejects negative or non-numeric price and quantity before anything is saved; zero is allowed.
- The CLI prints `error: <message>` and exits 1 on `create` failures.
- Three tests were added; all 7 pass.
- Blank fields still slip through, because `parseLine` defaults them: `widget::5` becomes quantity 1 and `widget:2:` becomes price 0.

**Known problems (none fixed yet)**

- **Concurrency:** there is no file locking, so two processes can lose each other's writes or issue duplicate invoice numbers.
- **Corruption:** saves are not atomic and `load` has no error handling, so a truncated file crashes every command.
- **Numbering:** one malformed number in the file makes later ones `INV-2026-0NaN`, and the year comes from local time while `createdAt` is UTC.
- **`paid` with an unknown number:** crashes with a stack trace instead of a "not found" message.
- **Tax:**
  - Unknown regions are silently untaxed.
  - NY uses the New York City combined rate while the other states use base rates.
  - There are no exempt items or customers.
- **Rounding:** each figure is rounded independently, so displayed lines may not add up to the total by a cent.
- **Discount:** it is not validated, so a value above 1 or a non-number gives negative or `NaN` totals.

**Proposed directions (plans only)**

- **Multi-currency:**
  - Add a `currency` field per invoice, defaulting to `USD`, with a `src/currency.js` table of codes and decimal places.
  - Make rounding and formatting currency-aware, and report outstanding totals per currency.
  - Never add amounts across currencies.
  - Moving to integer minor units first would fix the rounding issues.
- **PDF output:** use PDFKit in a new `src/pdf.js` with a `pdf <number>` command. A headless browser is too heavy for this project unless branded HTML invoices become a goal.
