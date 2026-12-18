The waitlist is in, following the meeting notes and house rules; all 31 tests pass (15 existing, 16 new). Nothing is committed.

## What changed

- **`src/waitlist.js` (new)** exports `joinWaitlist`, `leaveWaitlist` and `listWaitlist`, as the notes describe.
- **`src/bookings.js`**
  - `cancelBooking` and `cancelSeries` now hand freed slots over once the cancelling is finished (for a series, once after the whole series).
  - Entries are served oldest first through the same checks as `createBooking`, and each promotion sends one `promoted` message instead of `booked`.
  - The existing exports behave as before. I added one export, `check`, so the waitlist uses the same checks as bookings.
- **`src/store.js`**: `createStore()` now includes an empty `waitlist`.
- **`test/waitlist.test.js` (new)** covers joining, each refusal code, leaving, and the hand-over cases.
- **`README.md`**: a short paragraph on the waitlist.

## Decisions I made where the notes were silent

- **Blocked only by your own booking:** joining is refused with `conflict`. The notes say you wait because someone else's booking is in the way, and a booking would give `conflict` here.
- **Slot is free but you are at your daily limit:** joining is refused with `available`. The daily limit is not looked at on joining, and nobody else is in the way.
- **Duplicate and full at once:** `duplicate` is reported before `waitlist-full`.
- **Entry ids:** they come from the same counter as booking ids, so an entry id never equals a booking id. As a side effect, booking ids are no longer consecutive once someone has joined the waitlist.
- **Failure shape:** `joinWaitlist` failures are `{ ok: false, error }`, without the `conflicts` list that `createBooking` returns.
