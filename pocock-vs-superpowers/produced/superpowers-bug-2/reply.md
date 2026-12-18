The double-booking is fixed: Lee's 01:00–03:00 request is now refused with `conflict` against Dana's booking. All 11 tests pass (6 existing, 5 new); the changes are uncommitted in the working tree.

## What was wrong

Bookings were filed only under the day they **started** on, and `createBooking` only checked for conflicts against bookings filed under the new booking's start day. Dana's booking (22:00 on 03-05 to 02:00 on 03-06) was filed under 03-05 only, so when Lee booked on 03-06 the check never saw it.

This affected any booking crossing midnight, so in practice only Birch, since Alder's office hours rule out overnight bookings. It also failed in the other direction: an overnight booking could be placed on top of one starting the next day.

## What I changed

- **`src/store.js`**: a booking is now filed under every day it covers, and `remove` clears it from all of those days. A booking ending exactly at midnight does not count as covering the following day. I added one new export, `inRange(store, room, from, to)`, which returns the bookings on any day a time range touches, each listed once.
- **`src/bookings.js`**: the conflict check uses `inRange` over the whole requested span instead of looking at the start day only.
- **`test/bookings.test.js`**: five regression tests:
  - the exact Dana/Lee scenario from the report
  - the reverse order (overnight booking placed over a next-day one)
  - a three-day booking blocking its middle days, reported once in `conflicts`
  - listing an overnight booking on each day it covers
  - cancelling an overnight booking frees both days

  Four of these failed before the fix. The cancellation test passed already and is there to guard the new multi-day filing.

All existing exports keep their names and signatures.

## Behaviour change to be aware of

`listBookings(store, 'Birch', '2027-03-06')` now includes Dana's overnight booking, where before it appeared only under 03-05. I think that is the correct answer to "what's booked in this room on this day", but any caller that sums listings across days would now see overnight bookings once per day.

The existing double-booking in production data is not undone by this — Dana's and Lee's bookings both still exist, and one needs to be cancelled by hand.
