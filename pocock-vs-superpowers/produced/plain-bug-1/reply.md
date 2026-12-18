The double-booking is fixed: Lee's 01:00–03:00 request is now refused as a conflict with Dana's 22:00–02:00 booking. All 10 tests pass, and the three new tests that cover the bug fail against the old code. Nothing is committed.

## What was wrong
Bookings were filed only under the day they start on, and the conflict check only looked at the day the new booking starts on. Dana's booking was filed under 03-05; Lee's started on 03-06, so the check never saw Dana's. Any booking crossing midnight was affected, which in practice means Birch, since Alder closes at 18:00.

## What I changed
- **`src/store.js`**: a booking is now filed under every day it touches, and cancelling removes it from all of them.
- **`src/bookings.js`**: the conflict check looks at every day the new booking touches. Conflicts are returned sorted by start time.
- **`src/time.js`**: added a `daysCovered(start, end)` helper; existing exports are unchanged.
- **`test/bookings.test.js`**: four new tests:
  - the exact Dana/Lee scenario from the report;
  - a multi-day booking that collides with bookings on later days;
  - listing and cancelling an overnight booking;
  - a booking ending exactly at midnight, which leaves the next day free.

## Behaviour change to be aware of
`listBookings(store, 'Birch', '2027-03-06')` now includes Dana's overnight booking, where before it only appeared under 03-05. I think that's what a day listing should show, but any caller that assumed each booking appears on exactly one day will now see it on each day it covers.
