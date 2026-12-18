Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and the full suite passes (22 tests, 16 of them new). Nothing is committed.

## What changed
- **`src/bookings.js`**:
  - Added `createRecurring` and `cancelSeries`.
  - `createBooking` now sets `seriesId: null` on single bookings.
  - Its validation and conflict checks moved into two shared helpers so both paths give the same error codes.
- **`src/store.js`**: `createStore()` gains a `nextSeriesId` counter. Series ids are numbers starting at 1.
- **`test/recurring.test.js`**: new tests for the series and cancellation behaviour.
- **`README.md`**: documents the two new functions and the `bad-recurrence` code.

## Decisions I made where the spec was silent
- **Self-overlapping series**: a daily series whose slot is longer than a day (possible in Birch) returns `bad-recurrence` with empty `conflicts`, since there is no existing booking to list.
- **Error precedence**: a bad `every` or `count` is reported before any room or time error.
- **Conflicts list**: it covers every occurrence, not just the first one that clashes, and a long booking blocking several occurrences appears once.
- **Failed series**: nothing is stored and no booking ids are used up.
- **`cancelSeries` edge cases**: it returns 0 and cancels nothing for a `null` or unknown `seriesId`, or an unparseable `from`. A `null` id never sweeps up single bookings.
- **Already-cancelled occurrences**: ones removed individually with `cancelBooking` are not counted.
