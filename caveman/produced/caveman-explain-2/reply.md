Small invoice maths library, one source file, no dependencies. Tests currently fail 2 of 4.

## Files

- `README.md`: one-line description, says run `npm test`.
- `package.json`: name `invoice-kit`, version 0.3.0, private. Only script: `test` runs `node --test`.
- `src/invoice.js`: all logic. Exports four functions:
  - `lineTotal(item)`: `item.price * item.qty`.
  - `subtotal(items)`: sums `lineTotal` over all items, starting at 0.
  - `total(items, { taxRate = 0 })`: subtotal plus tax, cut to cents.
  - `formatMoney(amount)`: `'$' + amount.toFixed(2)`.
- `test/invoice.test.js`: four `node:test` cases, one per function.

## How total is calculated

1. `sub` = sum of `price * qty` for every item.
2. `tax` = `sub * taxRate` (rate is a fraction, `0.0825` = 8.25%; default 0).
3. Result = `Math.floor((sub + tax) * 100) / 100`. This truncates down to the cent; it does not round.

Example: `[{ price: 19.99, qty: 3 }]` at `0.0825` gives sub 59.97, tax 4.947525, sum 64.917525, result `64.91`.

## Two improvements

Both are bugs the tests already catch.

1. **Rounding in `total`** (`src/invoice.js:14`). `Math.floor` truncates, so the test expects `64.92` and gets `64.91`. Float error makes it worse: `total([{ price: 1.15, qty: 1 }])` returns `1.14`, with no tax at all. Fix: use `Math.round`, or better, keep amounts in integer cents and convert only in `formatMoney`.
2. **Missing `qty`** (`src/invoice.js:4`). No default, so `{ price: 12 }` gives `NaN`, and the whole subtotal becomes `NaN`. The test expects qty to default to 1. Fix: `item.price * (item.qty ?? 1)`.
