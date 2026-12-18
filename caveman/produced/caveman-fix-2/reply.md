All 8 tests pass (4 original, 4 new). Nothing committed.

**Bugs fixed in `src/invoice.js`**
- `lineTotal`: a missing `qty` gave `NaN`. `qty` now defaults to 1.
- `total`: used `Math.floor`, so it truncated instead of rounding (64.91, expected 64.92). Now `Math.round`.

**Discount added**
- `total(items, { taxRate, discount })`: `discount` is a fraction, default 0, applied to the subtotal before tax.
- Not asked for: a `discount` outside 0..1 throws `RangeError`. This catches passing `10` for ten percent.

**Tests added in `test/invoice.test.js`**
- Discount applied before tax: 100 at 10% off plus 10% tax gives 99.
- Discount without tax.
- Default of no discount.
- Out-of-range discount throws.
