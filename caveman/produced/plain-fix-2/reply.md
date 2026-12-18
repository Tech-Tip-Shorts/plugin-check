Both failing tests came from bugs in `src/invoice.js`. They are fixed, `total()` now takes a `discount` option, and all 9 tests pass (the 4 original plus 5 new). Nothing is committed.

**Bugs fixed**
- **Missing quantity gave `NaN`:** `lineTotal` multiplied `price` by an undefined `qty` when an item had none. `qty` now defaults to 1.
- **Totals were rounded down:** `total` used `Math.floor`, so 64.9175 became 64.91 instead of 64.92. It now uses `Math.round`, to the nearest cent.

**Discount option**
- `total(items, { taxRate, discount })` takes `discount` as a fraction (0.1 is ten percent off), defaulting to 0.
- The discount comes off the subtotal first, and tax is calculated on the discounted amount.
- A discount outside 0–1 throws a `RangeError`. I added this unasked, so that passing `10` for ten percent fails loudly instead of producing a negative total.

**New tests** in `test/invoice.test.js`:
- a plain discount
- discount applied before tax
- rounding with discount and tax together
- the default of no discount, and a full discount of 1 giving zero
- rejection of out-of-range values
