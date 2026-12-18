`invoice-kit` is a tiny Node library of invoice maths helpers with no dependencies; two of its four tests currently fail, and both failures are bugs in `src/invoice.js`.

## Files

- **`src/invoice.js`**: the whole library, exporting four functions: `lineTotal`, `subtotal`, `total` and `formatMoney`. Amounts are plain numbers in dollars.
- **`test/invoice.test.js`**: four tests using Node's built-in test runner, one per function.
- **`package.json`**: name, version 0.3.0, and a `test` script (`node --test`).
- **`README.md`**: a two-line description and how to run the tests.

## How a total is calculated

`total(items, { taxRate })` works in three steps:

1. **Line totals:** each item's `price * qty`.
2. **Subtotal:** the sum of the line totals.
3. **Tax and rounding:** it adds `subtotal * taxRate` (the rate defaults to 0), then truncates to cents with `Math.floor(x * 100) / 100`.

For example, 3 × $19.99 at 8.25% tax gives 59.97 + 4.9475 = 64.917525, which the function returns as 64.91.

## Two improvements

1. **Round instead of flooring** (`src/invoice.js:14`): the test expects the nearest cent (64.92), but `Math.floor` always rounds down, so invoices undercharge by up to a cent. `Math.round` fixes this case; doing the maths in integer cents would also avoid floating-point drift.
2. **Default `qty` to 1** (`src/invoice.js:4`): an item without `qty` gives `price * undefined`, which is `NaN` and poisons the subtotal and total. The test expects a missing quantity to mean one.
