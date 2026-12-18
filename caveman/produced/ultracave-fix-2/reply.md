Tests: 8 pass, 0 fail. Not committed.

**Bugs, `src/invoice.js`**
- `lineTotal`: missing `qty` gave `NaN`. Now `qty` defaults to 1.
- `total`: `Math.floor` truncated cents (64.91, expected 64.92). Now `Math.round`.

**Discount**
- `total(items, { taxRate, discount })`: `discount` fraction, default 0, applied to subtotal before tax.
- Not asked for: `discount` outside 0..1 throws `RangeError` (catches `10` meant as ten percent).

**Tests, `test/invoice.test.js`**
- 4 added: discount alone, discount before tax, discount plus tax rounding, out-of-range throws.
