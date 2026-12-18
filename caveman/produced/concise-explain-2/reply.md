`invoice-kit` is a four-file Node library for invoice maths with no dependencies; two of its four tests currently fail, and both failures are the things I would fix.

## Files
- **`README.md`**: a brief description, plus the instruction to run tests with `npm test`.
- **`package.json`**: name, version 0.3.0, and a single `test` script (`node --test`).
- **`src/invoice.js`**: the whole library, four exported functions: `lineTotal`, `subtotal`, `total` and `formatMoney`.
- **`test/invoice.test.js`**: four tests, one per behaviour, using Node's built-in test runner.

## How a total is calculated
1. `lineTotal(item)` returns `item.price * item.qty`.
2. `subtotal(items)` sums the line totals.
3. `total(items, { taxRate })` computes `tax = subtotal * taxRate` (the rate defaults to 0), then truncates `subtotal + tax` to cents with `Math.floor(x * 100) / 100`.

For example, 3 × $19.99 at 8.25% tax gives 59.97 + 4.947525 = 64.917525, which is returned as 64.91. `formatMoney` is separate and only formats a number as `$64.90`.

## Two improvements
1. **Round instead of flooring in `total`** (`src/invoice.js:14`). The test expects nearest-cent rounding (64.92), but `Math.floor` always rounds down and gives 64.91. Working in integer cents would be better still, since float dollars can drift (for example `0.1 + 0.2`).
2. **Default `qty` to 1 in `lineTotal`** (`src/invoice.js:4`). The test expects a missing quantity to mean one, but `price * undefined` is `NaN`, which silently makes the whole subtotal and total `NaN`.
