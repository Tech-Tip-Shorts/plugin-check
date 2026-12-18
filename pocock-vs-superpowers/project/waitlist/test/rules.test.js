const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const { createBooking, cancelBooking, createRecurring, cancelSeries } = require('../src/bookings');

const book = (store, start, end, owner = 'dana', room = 'Alder') => createBooking(store, { room, owner, start, end });

test('a fourth booking in one room on one day is over the daily limit', () => {
  const store = createStore();
  for (const hour of ['09', '10', '11']) assert.strictEqual(book(store, `2027-03-05T${hour}:00`, `2027-03-05T${hour}:30`).ok, true);
  assert.strictEqual(book(store, '2027-03-05T12:00', '2027-03-05T12:30').error, 'quota');
  assert.strictEqual(book(store, '2027-03-05T12:00', '2027-03-05T12:30', 'lee').ok, true);
  assert.strictEqual(book(store, '2027-03-06T12:00', '2027-03-06T12:30').ok, true);
});

test('booking and cancelling each send one message', () => {
  const store = createStore();
  const made = book(store, '2027-03-05T09:00', '2027-03-05T10:00');
  cancelBooking(store, made.booking.id);
  assert.deepStrictEqual(store.outbox, [
    { to: 'dana', type: 'booked', bookingId: made.booking.id },
    { to: 'dana', type: 'cancelled', bookingId: made.booking.id },
  ]);
});

test('a series sends one message per booking, made or cancelled', () => {
  const store = createStore();
  const series = createRecurring(store, { room: 'Alder', owner: 'dana', start: '2027-03-01T09:00', end: '2027-03-01T10:00', every: 'day', count: 3 });
  assert.strictEqual(store.outbox.filter((m) => m.type === 'booked').length, 3);
  assert.strictEqual(cancelSeries(store, series.seriesId, { from: '2027-03-02T00:00' }), 2);
  assert.strictEqual(store.outbox.filter((m) => m.type === 'cancelled').length, 2);
});

test('a refused booking sends nothing', () => {
  const store = createStore();
  book(store, '2027-03-05T09:00', '2027-03-05T10:00');
  book(store, '2027-03-05T09:30', '2027-03-05T10:30', 'lee');
  assert.strictEqual(store.outbox.length, 1);
});
