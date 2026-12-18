The waitlist is in: `joinWaitlist`, `leaveWaitlist` and `listWaitlist` are exported from `src/waitlist.js`, and cancelling a booking or a series now hands freed slots to people waiting. All 29 tests pass (the 15 existing ones plus 14 new ones in `test/waitlist.test.js`); nothing is committed.

## What changed

- **`src/waitlist.js` (new)**: the three functions you asked for, plus an internal `handOver(store, room)` that the cancellation code calls.
- **`src/rules.js` (new)**: the booking checks moved here unchanged from `src/bookings.js`, so bookings and the waitlist share one set of checks (house rule 1).
- **`src/bookings.js`**: `cancelBooking` looks at that room's waitlist after cancelling. `cancelSeries` looks once, after the whole series has gone. The exports are the same as before.
- **`src/store.js`**: `createStore()` now also returns `waitlist: []` and `nextEntryId: 1`.
- **`README.md`**: one paragraph describing the waitlist.

## Decisions I made where the notes were silent

- **Blocked only by your own booking**: joining is refused with `conflict`. The notes say you wait because "someone else's booking is in the way", and `conflict` is what a booking would return. If at least one blocking booking is someone else's, you can join.
- **Free slot, but you are at your daily limit**: joining is refused with `available`. The notes say the limit isn't looked at on joining, so the slot counts as free.
- **Both `duplicate` and `waitlist-full` apply**: `duplicate` wins.
- **Entry ids**: they use their own counter, separate from booking ids, so existing booking ids don't shift. An entry id and a booking id can therefore be the same number.
- **Refusal shape**: waitlist refusals are exactly `{ ok: false, error }`, without the `conflicts` array that `createBooking` adds.
- **Returned entries**: `joinWaitlist` and `listWaitlist` return copies, so callers can't alter the stored entries.

Because I couldn't confirm the test seams with you as the tdd skill asks, I chose them myself: the tests go only through the public functions and observe `store.outbox` and `listBookings`.
