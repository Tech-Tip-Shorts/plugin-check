The double-booking is fixed: Lee's 01:00–03:00 request in Birch is now refused as a `conflict` with Dana's 22:00–02:00 booking. All 10 tests pass (6 existing, 4 new), and the changes are uncommitted in the working tree.

## What was wrong

Bookings were filed only under the day they **start** on, and `createBooking` only checked for conflicts among bookings filed under the new booking's start day. Dana's booking was filed under 2027-03-05, Lee's request looked only at 2027-03-06, so the two were never compared. The overlap comparison itself was correct.

This affected any booking crossing midnight, which in practice means Birch (open around the clock, bookable for up to three days). Alder can't cross midnight, so it was never affected.

## What I changed

- **`src/store.js`**: a booking is now filed under every day it covers, and removed from all of them on cancel.
- **`src/bookings.js`**: the conflict check looks at every day the new booking covers, reporting each conflicting booking once, ordered by start time.
- **`src/time.js`**: added a small `daysCovered(start, end)` helper.
- **`test/bookings.test.js`**: added four regression tests:
  - the exact Dana/Lee scenario from the report;
  - multi-day bookings conflicting in both directions;
  - a booking ending at exactly midnight leaving the next day free;
  - an overnight booking being listed and cancelled cleanly.

All existing exports keep their signatures; `daysCovered` is the only addition.

## Behaviour change to know about

`listBookings(store, room, day)` now returns bookings that **cover** that day, not just ones that start on it. Dana's overnight booking now appears in Birch's list for both 03-05 and 03-06. I think that's the right answer for "what's in this room today", but any caller that assumed each booking appears on only one day would now see it repeated.

The store is in memory, so nothing needs migrating; any long-running process just needs a restart to pick up the fix.
