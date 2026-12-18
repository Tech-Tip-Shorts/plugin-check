## Files

- `README.md`: one-line description, `npm test`.
- `package.json`: name `invoice-kit`, version 0.3.0, private, no dependencies. `test` script: `node --test`.
- `src/invoice.js`: all logic, 4 exported functions. Amounts are plain float dollars.
  - `lineTotal(item)`: `item.price * item.qty`.
  - `subtotal(items)`: sum of `lineTotal`, start 0.
  - `total(items, { taxRate = 0 })`: see below.
  - `formatMoney(amount)`: `'$' + amount.toFixed(2)`.
- `test/invoice.test.js`: 4 `node:test` cases, one per function.

## Total calculation

1. `sub = subtotal(items)`: sum of `price * qty` per item.
2. `tax = sub * taxRate` (default 0).
3. `Math.floor((sub + tax) * 100) / 100`: truncates to cents, does not round.

Example, `[{ price: 19.99, qty: 3 }]` at `taxRate: 0.0825`: sub 59.97, tax 4.947525, sum 64.917525, returns 64.91.

## Improvements

`npm test` currently: 2 pass, 2 fail. Both failures are the two fixes.

1. **Rounding, `src/invoice.js:14`.** `Math.floor` truncates: test expects 64.92, gets 64.91. Float error also loses cents with no tax: `total([{ price: 1.15, qty: 1 }])` returns 1.14. Fix: `Math.round`, or better, integer cents throughout and convert only in `formatMoney`.
2. **Missing `qty`, `src/invoice.js:4`.** `{ price: 12 }` gives `12 * undefined` = `NaN`, which poisons subtotal and total. Test expects default 1. Fix: `const { price, qty = 1 } = item`, plus reject non-numeric input.

No files changed.
