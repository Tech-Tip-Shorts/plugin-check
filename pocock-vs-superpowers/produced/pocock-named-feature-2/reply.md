Recurring bookings are in: `createRecurring` and `cancelSeries` are exported from `src/bookings.js`, and all 25 tests pass (the 6 existing ones plus 19 new). Nothing is committed.

## What changed

- **`src/bookings.js`**
  - Added `createRecurring` and `cancelSeries`.
  - `createBooking` now sets `seriesId: null` on the booking it makes.
  - `createBooking`'s validation moved into a shared helper so both paths give the same error codes.
- **`src/store.js`**: added an `inSeries` lookup, used by `cancelSeries`.
- **`test/recurring.test.js`**: new, written test-first in three slices (success path, all-or-nothing failures, cancellation), all through the public functions.
- **`README.md`**: a "Recurring bookings" section.

## Decisions I made where the spec was silent

- **Occurrences that overlap each other** (e.g. a 25-hour Birch booking repeated daily) return `bad-recurrence` with empty `conflicts`. I didn't use `conflict` because there are no existing bookings to list.
- **`conflicts` covers the whole series**: every existing booking in the way of any occurrence, each listed once.
- **A bad `every` or `count` wins** over other errors, and any validity error (`too-long`, `outside-hours`, …) wins over `conflict`.
- **`seriesId` is a string** like `series-7`, built from the first booking's id. A failed series consumes no ids.
- **`count` must be an actual number**: `"3"` is rejected as `bad-recurrence`.
- **A series running past year 9999** returns `bad-time`, since later occurrences can't be written as time strings.
- **`cancelSeries` cancels nothing and returns 0** for an unparseable `from`, an unknown series, or a `null`/`undefined` seriesId, so it can never sweep up single bookings.
- **Occurrences already cancelled individually** with `cancelBooking` are not counted by `cancelSeries`.

One thing I left alone: `parse` in `src/time.js` maps years 0000–0099 to 1900–1999. With a start in that range, the first occurrence of a series keeps the string you gave while later ones come out in the 1900s.
