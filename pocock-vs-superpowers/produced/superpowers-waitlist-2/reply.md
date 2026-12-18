The waitlist is in and works as the meeting notes describe; the full suite passes (42 tests: the 15 existing ones plus 27 new). Nothing is committed.

## What changed

- **`src/waitlist.js`** (new) exports `joinWaitlist`, `leaveWaitlist` and `listWaitlist`, plus an internal `handOver(store, room)` that the cancel functions call.
- **`src/rules.js`** (new) holds the booking checks, moved out of `bookings.js` unchanged, so a handed-over slot passes exactly the same checks as `createBooking`.
- **`src/bookings.js`**: `cancelBooking` and `cancelSeries` now hand freed slots to the waitlist. A series is cancelled in full before the waitlist is looked at. Existing exports and their behaviour are unchanged.
- **`src/store.js`**: `createStore()` now includes `waitlist: []`. A store built without it still works.
- **`test/waitlist.test.js`** (new) covers joining, leaving, listing and hand-over.
- **`README.md`**: a short Waitlist section.

## Decisions I made where the notes were silent

- **Blocked only by your own booking:** joining is refused with `conflict`. The notes say you can only wait when someone else's booking is in the way, and `conflict` is what a booking attempt would return.
- **Slot is free but you are at your daily limit:** joining is refused with `available`. This follows "we do not look at the daily limit when someone joins", though the code reads oddly for someone who cannot actually book it.
- **Entry ids** come from the same counter as booking ids, so an entry id never equals a booking id.
- **Join refusals** return `{ ok: false, error }` without the `conflicts` array that `createBooking` includes.
- **`duplicate` is checked before `waitlist-full`**, so a repeat request at the five-entry cap reports `duplicate`.

The first two are the ones worth confirming with Dana, Lee and Sam; each is a one-line change in `joinWaitlist`.
