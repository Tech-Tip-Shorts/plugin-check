# Waitlist: notes from the planning meeting

Present: Dana, Lee, Sam. Written up by Sam.

People keep missing rooms because someone else got there first and then cancelled later. We agreed to
add a waitlist. What we settled:

**Joining.** You ask to wait for an exact slot: a room, a start and an end, the same fields as a
booking. You get back `{ ok: true, entry }`, where the entry is `{ id, room, owner, start, end }`.

- You can only wait for a slot you cannot have right now because someone else's booking is in the way.
  If the booking would simply succeed, we refuse with `available` (Lee: "just book it then").
- If the request is wrong in itself (unknown room, bad times, outside the room's hours, too long) we
  refuse with the same error code a booking would give.
- We do not look at the daily limit when someone joins. Dana pointed out that they might cancel one of
  their own bookings before the slot comes free, so it is only checked when the slot is handed over.
- The same person cannot wait twice for the identical room, start and end: `duplicate`.
- Nobody may have more than five entries waiting at once, across all rooms: `waitlist-full`.

**Leaving.** `leaveWaitlist` takes the entry's id and returns true if it removed something, false if
not. No message is sent for leaving.

**Handing slots over.** Whenever bookings are cancelled, by any route, we look at the waitlist for that
room once the cancelling is finished (for a series, after the whole series has been cancelled, not
between its bookings). We go through the entries oldest first. An entry that could now be booked,
under all the usual rules, is turned into an ordinary single booking for that person and leaves the
waitlist. An entry that still cannot be booked stays where it is, whatever the reason: the slot is
still partly taken, or the person is at their daily limit. It may get its turn after a later
cancellation. One cancellation can serve several entries if they all fit, and an older entry that
gets its slot can of course block a younger one that overlaps it.

**Telling people.** The person gets one message for the hand-over: `{ to, type: 'promoted', bookingId,
entryId }`. Sam: that replaces the usual `booked` message, it is not in addition to it.

**Listing.** `listWaitlist(store, room)` gives the entries waiting for that room, oldest first.

Not agreed, leave out for now: waiting for "any room", expiry of old entries, priorities.
