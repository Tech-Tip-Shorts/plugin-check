Two bugs in `src/invoice.js` were failing the tests; both are fixed, and `total()` now takes a `discount` option. All 9 tests pass (the 4 original plus 5 new); nothing is committed.

**Bugs fixed**
- **Missing quantity default:** `lineTotal` multiplied by `item.qty` even when it was absent, giving `NaN`. Quantity now defaults to 1.
- **Wrong rounding:** `total` used `Math.floor`, so it always rounded down (64.91 instead of 64.92 in the test). It now uses `Math.round` to round to the nearest cent.

**Discount option**
- `total(items, { taxRate, discount })` takes `discount` as a fraction (0.1 is ten percent off), defaulting to 0.
- The discount comes off the subtotal first, and tax is calculated on the discounted amount.
- A discount outside 0 to 1 (or `NaN`) throws a `RangeError`. I added this so that passing `10` for ten percent fails loudly rather than producing a negative total; say if you would rather it be clamped or left unchecked.

**Tests added** in `test/invoice.test.js`:
- no discount by default
- discount taken off the subtotal
- discount applied before tax
- a full discount gives a zero total
- out-of-range discounts are rejected
