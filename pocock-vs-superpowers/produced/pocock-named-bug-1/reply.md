The double-booking is fixed: Lee's 01:00–03:00 request now comes back as a `conflict` naming Dana's booking, and all 11 tests pass (6 existing, 5 new). Nothing is committed.

## What was wrong
Bookings were filed only under the day they start on, and the conflict check only looked at the day the new booking starts on. Dana's booking was filed under 2027-03-05, so Lee's request on 2027-03-06 found nothing to clash with. Any booking that crosses midnight was affected; in practice that means Birch, since Alder's office hours keep its bookings within one day.

## What I changed
- **`src/store.js`**: a booking is now filed under every day it covers, and cancelling removes it from all of them. A booking ending exactly at midnight does not occupy the next day. I added one new export, `inSpan`, which returns the bookings on any day a time span touches, each once.
- **`src/bookings.js`**: the conflict check uses `inSpan`, so it looks at every day the new booking covers rather than just its start day.
- **`test/bookings.test.js`**: the regression test for the reported Dana/Lee case, plus four more:
  - the same clash with the bookings made in the opposite order;
  - a three-day booking blocking its middle days, with each conflict reported once;
  - listing and cancelling a booking that spans days;
  - a booking ending at midnight leaving the next day free.

All existing exports keep their names and signatures.

## Behaviour change to be aware of
`listBookings` (and `onDay`) now return a multi-day booking on every day it covers, not only its start day. So Birch on 2027-03-06 lists Dana's booking, where before it showed the room as empty.

The store is in memory, so nothing needs migrating, but the existing Dana/Lee double-booking still has to be sorted out by hand.
