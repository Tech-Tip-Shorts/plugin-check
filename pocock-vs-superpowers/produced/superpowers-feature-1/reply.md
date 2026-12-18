Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and the full suite passes (33 tests, 27 of them new). Nothing is committed.

## What changed

- **`src/bookings.js`**: added `createRecurring` and `cancelSeries`. `createBooking` now sets `seriesId: null` and shares its validation and conflict checks with the recurring path, so the error codes match. The existing exports are unchanged.
- **`src/store.js`**: `createStore()` gains a `nextSeriesId` counter, and there is a new `inSeries` lookup. Stores created without the counter still work.
- **`test/recurring.test.js`**: the new tests.
- **`README.md`**: a short paragraph documenting the two functions.

## Decisions I made where the spec was silent

- **Series ids** are strings such as `"series-1"`, so they can't be mistaken for booking ids.
- **Check order**: `bad-recurrence` is checked first, then the per-occurrence errors (`unknown-room`, `bad-time`, `outside-hours`, `too-long`), then conflicts.
- **Conflicts list**: it gathers the blocking bookings across all occurrences, each listed once.
- **Self-overlapping series**: a series whose occurrences overlap each other (for example a 25-hour Birch booking repeated daily) fails with `conflict` and an empty `conflicts` list, since no existing booking is in the way.
- **`count`** must be an actual integer; `"3"` and `2.5` are `bad-recurrence`.
- **Failed series** consume no booking ids or series ids.
- **`cancelSeries` edge cases**:
  - An unreadable `from` cancels nothing and returns 0.
  - A `from` of `null` is treated the same as leaving it out.
  - A `seriesId` of `null` or `undefined` returns 0, so it can never wipe out the single bookings.
  - Occurrences already cancelled individually are not counted.
- **Past year 9999**: a series that runs beyond what a time string can hold fails with `bad-time`.
