The double-booking is fixed: a booking that runs past midnight now blocks overlapping bookings on every day it covers. All 9 tests pass, and the two new overlap tests fail against the old code. Nothing is committed.

**What was wrong**

The store filed each booking only under the day it starts, and `createBooking` only checked for conflicts among bookings filed under the new booking's start day. Dana's 22:00–02:00 booking was filed under 2027-03-05, so Lee's 01:00–03:00 request on 2027-03-06 never saw it. The same gap worked in reverse: a new multi-day booking ignored existing bookings on its later days. Only Birch was affected, because Alder's opening hours keep bookings within one day.

**What I changed**

- **`src/store.js`**: the store now also keeps an `occupied` index that files each booking under every day it touches, maintained by `add` and `remove`. A new export, `occupying(store, room, from, to)`, returns the bookings on any day a time span touches.
- **`src/bookings.js`**: `createBooking` takes its conflict candidates from `occupying` instead of from the start day only.
- **`test/bookings.test.js`**: three new tests:
  - the exact Dana/Lee scenario from the report, including that a back-to-back booking at 02:00 is still allowed;
  - the reverse case, where a long new booking overlaps something on a later day;
  - cancelling an overnight booking frees the following morning.

All existing exports are unchanged, and `onDay` behaves as before.

**Things to know**

- **Listing is unchanged**: `listBookings` still returns only bookings that start on the given day, so Dana's booking does not appear in Birch's list for 2027-03-06 even though it occupies the room until 02:00. I left that alone because it changes visible output; say if you want it to include carried-over bookings.
- **The existing double-booking remains**: the fix prevents new conflicts but does not undo Lee's booking, so someone needs to resolve the Dana/Lee clash by hand.
