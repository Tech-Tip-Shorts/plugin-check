Two bugs in `src/invoice.js` were failing the tests; both are fixed, the discount option is in, and all 7 tests pass.

**Bugs fixed**
- **Missing quantity:** `lineTotal` multiplied by `item.qty` even when it was absent, giving `NaN`. It now defaults to 1.
- **Rounding:** `total` used `Math.floor`, which always rounded down (64.91 instead of 64.92). It now uses `Math.round` to the nearest cent.

**Discount added**
- `total(items, { taxRate, discount })` takes `discount` as a fraction (0.1 = 10% off), defaulting to 0, and applies it to the subtotal before tax.
- A discount outside 0–1 throws a `RangeError`. I added this check unasked, so that passing `10` for ten percent fails loudly instead of producing a negative total.

**Tests added** in `test/invoice.test.js`: discount alone, discount applied before tax, and rejection of out-of-range values.

Nothing is committed.
