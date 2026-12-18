Two bugs in `src/invoice.js` were failing the tests; both are fixed, the discount option is in, and all 7 tests pass (4 original, 3 new).

- **Missing quantity:** `lineTotal` multiplied by `item.qty` even when it was absent, giving `NaN`. It now defaults `qty` to 1.
- **Rounding:** `total` used `Math.floor`, which truncated to the cent instead of rounding (64.91 instead of 64.92). It now uses `Math.round`.
- **Discount:** `total(items, { taxRate, discount })` takes `discount` as a fraction, default 0, and applies it to the subtotal before tax.
- **Tests:** the new ones in `test/invoice.test.js` cover a plain discount, discount combined with tax, and out-of-range values.

One thing you didn't ask for: a `discount` outside 0–1 throws a `RangeError`, so passing `10` for ten percent fails loudly rather than producing a negative total.

Nothing is committed.
