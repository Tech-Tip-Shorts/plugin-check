Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and all 19 tests pass (6 existing, 13 new). Nothing is committed.

What changed:
- **`src/bookings.js`**: added `createRecurring` and `cancelSeries`. `createBooking` now shares its validation with the series code and sets `seriesId: null` on single bookings. The existing exports behave as before.
- **`src/store.js`**: `createStore()` gains a `nextSeriesId` counter; series ids are numbers starting at 1.
- **`test/recurring.test.js`**: new tests for the series behaviour.
- **`README.md`**: a short paragraph on the two new functions.

Decisions I made where the spec was silent:
- **Conflicts reported**: `conflicts` lists every existing booking in the way of any occurrence, each one once, not just those blocking the first failing occurrence.
- **Series that overlaps itself**: this is only possible in Birch, with a daily series whose occurrences run longer than 24 hours. It returns `conflict` with an empty `conflicts` array, since no existing booking is in the way.
- **Order of checks**: a bad `every` or `count` is reported as `bad-recurrence` before the room and times are looked at. `count` must be an actual number, so `"3"` is rejected.
- **Running past year 9999**: a series that would do so returns `bad-time`.
- **`cancelSeries` edge cases**: an unparseable `from` cancels nothing and returns 0 rather than cancelling the whole series. A `seriesId` of `null` or `undefined` also returns 0, so it can never sweep up single bookings.
- **Already-cancelled occurrences**: ones removed earlier with `cancelBooking` are not counted in the return value.
