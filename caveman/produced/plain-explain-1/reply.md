`invoice-kit` is a small Node library of invoice maths helpers with no dependencies. Two of its four tests currently fail, and both failures point at real bugs in the code.

## What each file does

- **`README.md`**: a short description (line totals, subtotals, tax, money formatting) and the instruction to run tests with `npm test`.
- **`package.json`**: name, version 0.3.0, and a single script, `test`, which runs `node --test`.
- **`src/invoice.js`**: the whole library, four exported functions working on plain dollar numbers:
  - `lineTotal(item)` returns `item.price * item.qty`.
  - `subtotal(items)` sums `lineTotal` over all items.
  - `total(items, { taxRate })` returns subtotal plus tax, cut to two decimals.
  - `formatMoney(amount)` returns `'$' + amount.toFixed(2)`.
- **`test/invoice.test.js`**: four tests, one per behaviour: line total, quantity defaulting to 1, total rounding to the nearest cent, and money formatting.

## How a total is calculated

`total(items, { taxRate = 0 })` at `src/invoice.js:11` does three steps:

1. **Subtotal**: add up `price * qty` for every item.
2. **Tax**: multiply the subtotal by `taxRate` (0 if not given).
3. **Round**: compute `Math.floor((sub + tax) * 100) / 100`, which truncates to whole cents.

Using the test's example of 3 items at $19.99 with 8.25% tax:

- Subtotal: 19.99 × 3 = 59.97
- Tax: 59.97 × 0.0825 = 4.947525
- Sum: 64.917525, which the floor turns into **64.91**

The test expects 64.92 (nearest cent), so it fails.

## Two things I would improve

1. **Round to the nearest cent instead of flooring** (`src/invoice.js:14`). `Math.floor` always rounds down, so totals come out up to a cent low, contradicting the test. `Math.round` would fix this case. A more robust fix is to do the maths in integer cents, since floating-point dollars cause their own errors (e.g. `0.1 + 0.2 !== 0.3`).

2. **Default `qty` to 1** (`src/invoice.js:3`). An item without `qty` gives `price * undefined`, which is `NaN`, and that poisons the subtotal and total. The test "quantity defaults to one" expects `[{ price: 12 }, { price: 3, qty: 2 }]` to sum to 18 but gets `NaN`. Changing the function to `lineTotal({ price, qty = 1 })` would fix it.

No files were changed.
