The waitlist is in: `joinWaitlist`, `leaveWaitlist` and `listWaitlist` are exported from `src/waitlist.js`, and cancelling a booking or a series now hands freed slots to waiting entries. All 27 tests pass (15 existing, 12 new in `test/waitlist.test.js`); nothing is committed.

## What changed

- **`src/waitlist.js`** (new): the three functions, plus the hand-over step that the cancel functions call.
- **`src/rules.js`** (new): the booking checks moved here unchanged from `bookings.js`, so bookings and the waitlist share one set of checks. The only addition is an option to skip the daily limit, used when joining.
- **`src/bookings.js`**: `cancelBooking` and `cancelSeries` serve the room's waitlist once the cancelling is finished (for a series, after all its bookings are gone). Its exports are unchanged.
- **`src/store.js`**: `createStore()` now includes `waitlist: []`.

## Decisions I made where the notes were silent

- **Free slot but at the daily limit:** joining returns `available`, because the limit is not looked at when joining and nobody's booking is in the way. Booking it would then give `quota`.
- **Blocked only by your own booking:** joining is refused with `conflict` (and the conflicting bookings), since the notes say you wait only when someone else's booking is in the way. If someone else's booking also overlaps, joining is allowed.
- **Duplicate versus full:** when both apply, the answer is `duplicate`.
- **Entry ids:** they come from the same counter as booking ids, so an entry id never equals a booking id.
- **Message order:** on cancellation the `cancelled` messages go out first, then the `promoted` ones.
- **Bad input:** `joinWaitlist(store)` with no request object returns `unknown-room` rather than throwing.

One existing behaviour I noticed and left alone: `cancelSeries` with an unparseable `from` cancels every booking in the series from 1970 onwards rather than refusing.
