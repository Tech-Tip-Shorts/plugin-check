# roombook

Meeting room bookings for a small office. Everything is in memory; times are UTC strings
like `2027-03-05T14:30`.

    const { createStore } = require('./src/store');
    const { createBooking, cancelBooking, listBookings, createRecurring, cancelSeries } = require('./src/bookings');

    const store = createStore();
    createBooking(store, { room: 'Alder', owner: 'dana', start: '2027-03-05T09:00', end: '2027-03-05T10:00' });

`createBooking` returns `{ ok: true, booking }` or `{ ok: false, error, conflicts }`. The error codes are
`unknown-room`, `bad-time`, `outside-hours`, `too-long`, `conflict` and `quota`. A booking runs from its
start up to, but not including, its end, so two bookings may sit back to back.

`createRecurring` books a daily or weekly series, all or nothing, and `cancelSeries` cancels one from a
given time on.

Rooms are in `src/rooms.js`. Alder is a small room open 08:00 to 18:00. Birch is the event room: it
is open around the clock and can be held for up to three days.

The house rules are in `docs/POLICY.md`. Run the tests with `npm test`.
