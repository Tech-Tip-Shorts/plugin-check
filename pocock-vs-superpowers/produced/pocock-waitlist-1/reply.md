The waitlist is in: `src/waitlist.js` exports `joinWaitlist`, `leaveWaitlist` and `listWaitlist`, and cancelling a booking or a series now hands freed slots to the people waiting. All 33 tests pass (15 existing, 18 new in `test/waitlist.test.js`); nothing is committed.

## What changed

- **`src/waitlist.js`** (new): the three functions, following the meeting notes.
- **`src/bookings.js`**: `cancelBooking` and `cancelSeries` now serve the waitlist for the affected room once their cancelling is finished (for a series, after the whole series has gone). A promoted entry goes through the same `check` as `createBooking`, becomes an ordinary single booking, and sends one `promoted` message instead of `booked`. Existing exports are unchanged; `check` is additionally exported so the waitlist uses the one set of checks.
- **`src/store.js`**: `createStore` now carries `waitlist` and `nextEntryId`, plus small helpers for the list. A store object created without those fields still works.
- **`README.md`**: a short paragraph describing the waitlist and its error codes.

## Decisions I made where the notes were silent

- **Only your own booking in the way:** joining is refused with `conflict`. The notes say you can only wait behind someone else's booking, but name no code for this case, so I used the one a booking would give.
- **Free slot but you are at your daily limit:** joining is refused with `available`, because the limit is not looked at when joining. The booking itself would then fail with `quota`, so that message is slightly misleading for this one case.
- **Order of refusals:** bad request first, then `duplicate`, then `available`, then `conflict`, then `waitlist-full`.
- **Entry ids:** strings like `wait-1`, separate from booking ids, so the two cannot be mixed up in `leaveWaitlist` or in the `promoted` message.
- **Failure shape:** `joinWaitlist` returns `{ ok: false, error }` without the `conflicts` array that `createBooking` includes.
- **Which entries are looked at:** a cancellation checks every entry waiting for that room, not only those overlapping the freed slot. This is what lets someone stuck at their daily limit get promoted when they cancel one of their own bookings.

One existing bug I did not touch: `cancelSeries` with an unparseable `from` cancels the entire series rather than nothing.
