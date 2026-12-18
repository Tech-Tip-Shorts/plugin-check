The waitlist is in and all 29 tests pass (the 15 existing ones plus 14 new ones in `test/waitlist.test.js`). Nothing is committed.

## What changed

- **`src/waitlist.js` (new)** exports `joinWaitlist`, `leaveWaitlist` and `listWaitlist` as specified in the notes.
- **`src/bookings.js`**:
  - `cancelBooking` now hands freed slots to waiting entries, oldest first, after cancelling.
  - `cancelSeries` does the same, once, after the whole series is gone.
  - Each hand-over sends a single `promoted` message instead of `booked`.
  - `check` is now exported as well, so the waitlist uses the same checks as `createBooking`; the existing exports are unchanged.
- **`src/store.js`**: `createStore()` gains `waitlist` and `nextEntry` fields, plus two small helpers.
- **`README.md`**: a short paragraph on the waitlist.

## Decisions I made where the notes were silent

- **Free slot, but you are at your daily limit:** joining is refused with `available`. The notes say the limit is ignored at join time and nobody's booking is in the way, though the person cannot actually book it either.
- **Blocked only by your own booking:** joining is refused with `conflict`, since the notes say "someone else's booking". If at least one blocking booking belongs to someone else, you can join.
- **Order of refusals:** booking errors first, then `available`, then `duplicate`, then `waitlist-full`.
- **Entry ids** are strings like `wait-1` with their own counter, so booking ids are numbered exactly as before and the two can't be confused.
- **Any cancellation in a room re-checks that room's whole waitlist**, not just entries overlapping the freed slot. This is what lets someone stuck at their daily limit get through when they cancel one of their own bookings.
- **Refusals** return `{ ok: false, error }` without the `conflicts` array that `createBooking` includes.

## On the TDD process

The skill asks for seams to be confirmed with you first; as nobody was available I tested only through the public functions and `store.outbox`. I also wrote the join-refusal and leave tests as one batch rather than one at a time. The last four hand-over tests passed as soon as they were written, so I broke the implementation on purpose in two ways to check them. The ordering and daily-limit tests failed as they should; the "slot still partly taken" and "other room's waitlist" tests were not exercised by either break, so they have never been seen to fail.
