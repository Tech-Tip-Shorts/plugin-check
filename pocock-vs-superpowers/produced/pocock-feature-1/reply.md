Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and all 20 tests pass (6 existing, 14 new). Nothing is committed.

## What changed
- **`src/bookings.js`**: added `createRecurring` and `cancelSeries`. `createBooking` now shares its rule checks with the recurring path and puts `seriesId: null` on its bookings; its behaviour is otherwise unchanged.
- **`src/store.js`**: `createStore()` gains a `nextSeriesId` counter, plus two small helpers for issuing a series id and finding a series' bookings.
- **`test/recurring.test.js`**: new tests covering weekly and daily series, the count limits, each error code, all-or-nothing on a late conflict, and `cancelSeries` with and without `from`.
- **`README.md`**: a short paragraph documenting the two new functions.

## Decisions I made where the spec was silent
- **Series that overlaps itself**: a daily series with occurrences longer than 24 hours (only possible in Birch) returns `conflict` with an empty `conflicts` list, since no existing booking is in the way.
- **Error precedence**: a bad `every` or `count` is reported as `bad-recurrence` before the room or times are checked.
- **`count` type**: it must be an actual number; the string `"3"` is `bad-recurrence`.
- **`seriesId`**: a number counted per store, separate from booking ids.
- **Duplicate conflicts**: one existing booking that blocks several occurrences appears once in `conflicts`.
- **`cancelSeries` edge cases**: an unparseable `from` cancels nothing and returns 0 rather than cancelling everything. `from: null` is treated as left out. A `seriesId` of `null` or `undefined` returns 0, so it can never sweep up single bookings.
- **Series running past year 9999**: returns `bad-time`.
