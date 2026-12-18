The double-booking is fixed: a booking that runs past midnight now blocks overlapping bookings on the following days. All 8 tests pass, including two new regression tests; nothing is committed.

**What was wrong:** bookings are filed under the day they start on, and `createBooking` only checked for conflicts among bookings filed under the new booking's start day. Dana's booking was filed under 2027-03-05, so Lee's request starting on 2027-03-06 never saw it. Only Birch was affected, since Alder's opening hours keep every booking within one day.

**What I changed:**
- `src/bookings.js`: the conflict check now gathers bookings from every start day that could overlap the requested slot. That covers days back as far as the room's maximum booking length, and forward to the requested end. Exports and the store's layout are unchanged.
- `test/bookings.test.js`: one test reproduces the Dana/Lee case exactly, and one covers a three-day booking overlapped from either end. Both also check that back-to-back bookings are still allowed.

Things I left alone that you should know about:
- **Existing double-bookings:** the fix prevents new ones but does not detect or resolve any already in the store, such as Lee's.
- **`listBookings`:** it still lists a booking only under its start day, so Birch on 2027-03-06 does not show Dana's booking. Changing that would alter what an existing export returns, so I did not.
- **`maxHours`:** the look-back relies on no stored booking being longer than the room's current `maxHours`. If that limit is ever lowered while longer bookings exist, those could be missed.
