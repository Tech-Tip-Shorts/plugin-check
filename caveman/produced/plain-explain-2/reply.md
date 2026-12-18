`invoice-kit` is a tiny, dependency-free Node library of invoice maths helpers. Two of its four tests currently fail, and both failures are bugs in the code that the tests correctly catch. I changed no files.

## What each file does

- **`README.md`**: a short description of the helpers (line totals, subtotals, tax, money formatting) and the instruction to run `npm test`.
- **`package.json`**: names the package (`invoice-kit`, version 0.3.0, private) and defines one script, `test`, which runs Node's built-in test runner (`node --test`).
- **`src/invoice.js`**: all the logic, in four exported functions working on plain numbers in dollars:
  - `lineTotal(item)` returns `item.price * item.qty`.
  - `subtotal(items)` sums `lineTotal` over all items.
  - `total(items, { taxRate })` returns the subtotal plus tax, cut to cents.
  - `formatMoney(amount)` returns a string like `$64.90`.
- **`test/invoice.test.js`**: four tests, one per behaviour: line total, quantity defaulting to one, rounding the total to the nearest cent, and money formatting.

## How a total is calculated

`total(items, { taxRate = 0 })` at `src/invoice.js:11` does three steps:

1. **Subtotal:** multiply each item's `price` by its `qty` and add the results.
2. **Tax:** multiply the subtotal by `taxRate` (0 if not given).
3. **Cut to cents:** `Math.floor((sub + tax) * 100) / 100`, which truncates down rather than rounding.

For example, 3 × $19.99 at 8.25% tax gives a subtotal of 59.97 and tax of about 4.9475, so 64.917525 in all. The code returns 64.91, where the test expects 64.92.

## Two things I would improve

1. **Round to the nearest cent instead of flooring** (`src/invoice.js:14`). `Math.floor` always rounds down, so totals can come out a cent short; this is the failing test "total rounds to the nearest cent" (`64.91 !== 64.92`). `Math.round` would fix this case. A sturdier fix is to do the maths in integer cents, since floating-point dollars can produce values like 64.99999 that round the wrong way.

2. **Default `qty` to 1** (`src/invoice.js:4`). An item with no `qty` gives `price * undefined`, which is `NaN`, and that spreads through `subtotal` and `total`. This is the failing test "quantity defaults to one" (`NaN !== 18`). Defaulting the quantity to 1 in `lineTotal` fixes it.
