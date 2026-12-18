Small CommonJS library for invoice maths, no dependencies. `npm test` currently fails 2 of 4 tests. No files changed.

## Files

- `README.md`: one-line description, says run `npm test`.
- `package.json`: name `invoice-kit`, version 0.3.0, private. Only script: `test` runs `node --test`.
- `src/invoice.js`: all logic, four exported functions. Amounts are plain numbers in dollars.
  - `lineTotal(item)`: `item.price * item.qty`.
  - `subtotal(items)`: sums `lineTotal` over items, starting at 0.
  - `total(items, { taxRate })`: subtotal plus tax, cut to cents.
  - `formatMoney(amount)`: `'$' + amount.toFixed(2)`.
- `test/invoice.test.js`: four `node:test` cases, one per function.

## How a total is calculated

1. `sub` = sum of `price * qty` over all items.
2. `tax = sub * taxRate`; `taxRate` defaults to 0.
3. Result = `Math.floor((sub + tax) * 100) / 100`, which truncates to cents and does not round.

Example from the tests: `19.99 * 3 = 59.97`, tax at 0.0825 is `4.947525`, sum is `64.917525`, result is `64.91`.

## Two improvements

1. **Round, don't floor** (`src/invoice.js:14`). The test expects `64.92` (nearest cent) but gets `64.91`. `Math.floor` undercharges and also rounds negative totals (credits) the wrong way. Use `Math.round`, or better, do the maths in integer cents to avoid float drift.
2. **Default `qty` to 1** (`src/invoice.js:4`). An item without `qty` gives `price * undefined = NaN`, which poisons the subtotal and total. The test expects `18` and gets `NaN`. Fix: `item.price * (item.qty ?? 1)`.
