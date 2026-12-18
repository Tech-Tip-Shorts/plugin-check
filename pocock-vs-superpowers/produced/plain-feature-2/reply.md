Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and all 19 tests pass (the 6 existing ones plus 13 new). Nothing is committed.

## What changed

- **`src/bookings.js`**:
  - `createRecurring` checks every occurrence before storing any, so a failure leaves the store untouched and uses up no booking ids.
  - `cancelSeries` is new.
  - `createBooking` now sets `seriesId: null`; it shares its validation with the series code through one internal helper.
  - Existing exports are unchanged.
- **`src/store.js`**: `createStore()` gains a `nextSeriesId` counter. Series ids are numbers starting at 1, counted separately from booking ids.
- **`test/recurring.test.js`**: new tests for the series and cancellation behaviour.
- **`README.md`**: a paragraph documenting the two new functions.

## Decisions I made where the spec was silent

- **Series that overlaps itself:** if one occurrence runs past the start of the next (for example a 25-hour Birch booking repeated daily), it returns `conflict` with `conflicts: []`, since no existing booking is in the way. `bad-recurrence` would also have been defensible.
- **Conflicts list:** it covers every occurrence, not just the first one that fails, and an existing booking that blocks several occurrences appears once.
- **Check order:** a bad `every` or `count` is reported before anything else, so an unknown room with `count: 0` gives `bad-recurrence`.
- **`count` type:** it must be an actual number, so `"3"` is `bad-recurrence`.
- **"One day later":** this means exactly 24 hours in UTC, matching how the project treats times.
- **`cancelSeries` with a null or undefined id:** it returns 0, so it can never sweep up single bookings, which all have `seriesId: null`.
- **`cancelSeries` with an unreadable `from`:** it cancels nothing and returns 0, rather than falling back to cancelling everything.
- **`from: null`:** it is treated the same as leaving `from` out.
- **Individually cancelled occurrences:** one already removed with `cancelBooking` is simply not counted by a later `cancelSeries`.
