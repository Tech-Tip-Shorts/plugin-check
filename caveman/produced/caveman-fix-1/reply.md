Tests pass: 8 of 8. Nothing committed.

**Bugs fixed in `src/invoice.js`**
- `lineTotal`: missing `qty` gave `NaN`. `qty` now defaults to 1.
- `total`: `Math.floor` rounded down (64.91, expected 64.92). Now `Math.round`, nearest cent.

**Discount added**
- `total(items, { taxRate, discount })`: `discount` is a fraction, default 0, applied to subtotal before tax.
- Not asked for: `discount` outside 0..1 throws `RangeError`. This stops `10` being passed to mean ten percent.

**Tests added in `test/invoice.test.js`**
- Discount applied before tax (100, 10% off, 20% tax = 108).
- Discount without tax.
- No discount by default.
- Out-of-range discount throws.
