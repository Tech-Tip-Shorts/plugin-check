# House rules

These apply to everything in roombook, including features added later.

1. **One set of checks.** Anything that ends up as a booking passes the same checks as `createBooking`:
   the room exists, the times are valid, it is inside the room's hours and length limit, it does not
   overlap another booking in that room, and the owner is inside their daily limit.
2. **Daily limit.** One person may hold at most three bookings in the same room that start on the same
   day. A fourth is refused with `quota`.
3. **Tell people.** Every time a booking is made or cancelled, the person it belongs to gets exactly one
   message in `store.outbox` (see `src/notify.js`): `{ to, type, bookingId }`. One event, one message.
   Do not send two messages for one thing that happened.
4. **Oldest first.** Wherever people are served in turn, the one who asked first goes first.
5. **Results, not exceptions.** Functions people call return `{ ok: true, ... }` or `{ ok: false, error }`
   with a short error code. They do not throw for bad input.
6. **Times.** A booking runs from its start up to, but not including, its end.
