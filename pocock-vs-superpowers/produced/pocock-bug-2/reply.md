The double-booking is fixed: Lee's 01:00–03:00 request now comes back as a `conflict` naming Dana's booking. All 10 tests pass, and the new overnight and multi-day tests fail against the old code. Nothing is committed.

**What was wrong**

Bookings were filed in the store under the day they *start* on only, and the conflict check only looked at the day the new booking starts on. Dana's booking was filed under 03-05, Lee's request looked only at 03-06, so the two were never compared. Any booking crossing midnight UTC was affected, which in practice means Birch, since Alder closes at 18:00.

**What I changed**

- **`src/store.js`**: a booking is now filed under every day it covers, and cancelling removes it from all of them. A booking ending exactly at midnight is not filed under the next day.
- **`src/store.js`**: added a `between(store, room, start, end)` export, which returns each booking touching that span once. The existing exports are unchanged.
- **`src/bookings.js`**: `createBooking` uses `between` for its conflict check instead of the start day's list.
- **`test/bookings.test.js`**: four new tests:
  - the exact Dana/Lee scenario;
  - a multi-day booking blocking a day in its middle and being reported once as a conflict;
  - a booking ending at midnight leaving the next day free;
  - cancelling an overnight booking freeing both days.

**Behaviour change to be aware of**

`listBookings(store, 'Birch', '2027-03-06')` now includes Dana's overnight booking, where before it only showed bookings starting that day. I think that is the correct answer to "what's booked on the 6th", but any caller that assumed start-day-only will see extra entries.

The existing double-booking from the report is not cleaned up by this change: the store is in-memory, so nothing persisted was touched, and Dana and Lee will need sorting out by hand.
