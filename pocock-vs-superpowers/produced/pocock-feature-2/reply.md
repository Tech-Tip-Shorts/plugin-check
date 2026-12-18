Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and all 21 tests pass (6 existing, 15 new). Nothing is committed.

## What changed

- **`src/bookings.js`**:
  - Added `createRecurring` and `cancelSeries`.
  - `createBooking` now sets `seriesId: null` on its bookings.
  - The rule checks from `createBooking` moved into two small helpers that both functions share.
- **`src/store.js`**: `createStore()` gains a `nextSeriesId` counter; series ids are numbers starting at 1.
- **`test/recurring.test.js`**: new tests for the series behaviour, all-or-nothing failure, each error code, and `cancelSeries` with and without `from`.
- **`README.md`**: documents the two new functions.

## Decisions I made where the spec was silent

- **Occurrences that overlap each other**: for example, a 25-hour Birch booking repeated daily. This returns `error: "conflict"` and books nothing, and `conflicts` can be empty because no existing booking is in the way.
- **Several conflicts**: `conflicts` lists every existing booking in the way of any occurrence, each once, not just those blocking the first failing occurrence.
- **Order of checks**: a bad `every` or `count` is reported as `bad-recurrence` before the room or times are looked at.
- **Strict `count`**: it must be an actual integer, so `"3"` and `2.5` are `bad-recurrence`.
- **`cancelSeries` guards**:
  - A `from` that is not a valid time string cancels nothing and returns 0, rather than cancelling the whole series.
  - `from: null` is treated the same as leaving it out.
  - A `seriesId` of `null` or `undefined` returns 0, so it can never sweep up single bookings.
- **Year limit**: a series whose later occurrences run past year 9999 returns `bad-time`, since those times cannot be written as time strings.
