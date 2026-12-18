The double-booking is fixed: Lee's 01:00–03:00 request now comes back as a `conflict` naming Dana's booking. All 11 tests pass (6 existing, 5 new); nothing is committed.

## What was wrong

Bookings were filed only under the day they start on, and the conflict check only looked at the day the new booking starts on. Dana's booking (22:00 on the 5th to 02:00 on the 6th) was filed under 2027-03-05. Lee's booking started on the 6th, so the check looked at an empty list for the 6th and let it through.

Only Birch could hit this, because Alder's opening hours stop a booking crossing midnight. The same flaw had three other effects, which the fix also covers:

- **Reverse order:** booking the later slot first and then the past-midnight one was also accepted.
- **Multi-day holds:** a three-day Birch hold only blocked its first day.
- **Listing:** `listBookings` for the 6th did not show Dana's booking.

## What I changed

- **`src/store.js`**: a booking is now filed under every day it covers, and `remove` clears it from all of them. I added one new export, `between(store, room, from, to)`, which returns each booking touching a time span once.
- **`src/bookings.js`**: `createBooking` checks conflicts against `between(...)` rather than the start day only.
- **`test/bookings.test.js`**: five regression tests. Four failed before the fix: the exact Dana/Lee scenario, the reverse order, a multi-day hold, and listing on both days. The fifth, cancelling a past-midnight booking, passed before the fix too and is there to guard the new removal code.
- **`README.md`**: one sentence documenting the behaviour.

All existing exports keep their signatures. The one behaviour change is that `onDay` and `listBookings` now return bookings that cover the day, not just those that start on it, so a past-midnight booking appears on both days.
