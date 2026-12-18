The waitlist is in and all 33 tests pass (15 existing, 18 new); nothing is committed.

## What changed

- **`src/waitlist.js`** (new): exports `joinWaitlist`, `leaveWaitlist` and `listWaitlist` as specified in the notes. It also exports `handOver`, which the cancel paths use internally.
- **`src/rules.js`** (new): the booking checks moved here unchanged from `bookings.js`, so the waitlist and bookings share one set of checks (house rule 1).
- **`src/bookings.js`**: `cancelBooking` and `cancelSeries` now run the hand-over for the room once cancelling is finished. For a series that is after the whole series is gone. Existing exports and return values are unchanged.
- **`src/store.js`**: `createStore()` gains `waitlist: []` and `nextEntryId: 1`. Stores created without these fields still work.
- **`test/waitlist.test.js`** (new) and a short waitlist section in **`README.md`**.

## Decisions I made where the notes were silent

- **Blocked only by your own booking:** refused with `conflict`. The notes say you wait because "someone else's booking is in the way", so I read own-only conflicts as not waitable. If at least one other person's booking overlaps, joining is allowed.
- **Free slot, but you are at your daily limit:** refused with `available`, because the notes say the limit is not looked at when joining. A real booking attempt would then return `quota`.
- **Order of refusals:** bad request first, then `duplicate`, then `available`, then own-only `conflict`, then `waitlist-full`.
- **Entry ids:** numbers from their own counter (1, 2, …), separate from booking ids, so an entry and a booking can share a number.
- **Refusal shape:** `{ ok: false, error }` with no `conflicts` field, unlike `createBooking`.
- **Returned entries are copies:** changing what `joinWaitlist` or `listWaitlist` returns does not alter the waitlist.

One existing oddity I left alone: `cancelSeries` with an unparseable `from` cancels the whole series. That now also triggers hand-overs for the room.
