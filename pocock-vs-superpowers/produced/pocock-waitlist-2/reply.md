The waitlist is in and all 32 tests pass (15 existing, 17 new); nothing is committed.

## What changed

- **`src/waitlist.js` (new)**: exports `joinWaitlist`, `leaveWaitlist` and `listWaitlist` as specified in the notes, plus an internal `handOver(store, room)` that the cancel paths call.
- **`src/rules.js` (new)**: the booking checks moved here from `bookings.js` unchanged, so bookings and the waitlist share one set of checks. Joining uses a flag that skips only the daily limit; the hand-over runs the full check.
- **`src/bookings.js`**: `cancelBooking` now hands over after removing the booking. `cancelSeries` removes the whole series first, then hands over once. Exports are unchanged.
- **`src/store.js`**: `createStore()` gains `waitlist: []` and `nextEntryId: 1`. Stores without those fields still work.
- **`test/waitlist.test.js` (new)** and a short paragraph in `README.md`.

## Decisions I made where the notes were silent

- **Blocked only by your own booking:** joining is refused with `conflict` (and the conflicting bookings), since the notes say you wait for *someone else's* booking. If anyone else's booking also overlaps, you can join.
- **Slot is free but you are at your daily limit:** joining is refused with `available`, because the limit is not looked at when joining. The booking itself would then be refused with `quota`, so that answer is slightly misleading; say if you'd prefer `quota` here.
- **Entry ids** are strings like `wait-1` with their own counter, so they never collide with booking ids and don't shift booking numbering.
- **Refusal shape** is `{ ok: false, error }` without the `conflicts` array that booking refusals carry, except in the own-booking `conflict` case.
- **Refusal order:** when a request is both a duplicate and over the five-entry cap, it gets `duplicate`.
- **Message order:** the `cancelled` messages go out first, then the `promoted` ones; a promotion sends no `booked` message.

One thing I noticed in existing code and left alone: `cancelSeries` with an unparseable `from` cancels the whole series rather than refusing.
