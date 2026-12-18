**Files**

- `README.md`: one-line description, `npm test`.
- `package.json`: name `invoice-kit`, v0.3.0, private, no dependencies. `test` script: `node --test`.
- `src/invoice.js`: 4 exported functions. Amounts: plain JS numbers, dollars.
  - `lineTotal(item)`: `item.price * item.qty`
  - `subtotal(items)`: sum of `lineTotal`, start 0
  - `total(items, { taxRate = 0 })`: see below
  - `formatMoney(amount)`: `'$' + amount.toFixed(2)`
- `test/invoice.test.js`: 4 `node:test` cases, one per function.

**Total calculation** (`src/invoice.js:11`)

1. `sub` = sum of `price * qty` over items.
2. `tax = sub * taxRate` (default 0).
3. `Math.floor((sub + tax) * 100) / 100`: truncates to cent, not rounds.

Example: `[{ price: 19.99, qty: 3 }]`, `taxRate: 0.0825` gives sub 59.97, tax 4.947525, sum 64.917525, result 64.91.

**Improvements**

`npm test` now: 2 pass, 2 fail. Both failures are code bugs the tests already specify.

1. **Round, not floor** (`src/invoice.js:14`). Test expects 64.92, gets 64.91. `Math.floor` always undercharges a partial cent. Float error makes it worse: exact-cent sums like 0.1 + 0.2 can land just below the cent and lose a whole cent. Fix: `Math.round`, or better, integer cents throughout and convert to dollars only in `formatMoney`.
2. **Default `qty` to 1** (`src/invoice.js:4`). Missing `qty` gives `price * undefined` = `NaN`, which poisons subtotal and total. Test expects 18, gets `NaN`. Fix: `const { price, qty = 1 } = item`. Add validation too: throw on non-numeric or negative `price`/`qty`, so bad input fails loudly instead of returning `NaN`.

No files changed.
