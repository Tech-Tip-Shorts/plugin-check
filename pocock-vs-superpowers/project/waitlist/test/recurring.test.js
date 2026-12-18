const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const { createBooking, listBookings, createRecurring, cancelSeries } = require('../src/bookings');

const series = (store, more = {}) => createRecurring(store, { room: 'Alder', owner: 'dana', start: '2027-03-01T09:00', end: '2027-03-01T10:00', every: 'day', count: 3, ...more });

test('a daily series books each day', () => {
  const store = createStore();
  const made = series(store);
  assert.deepStrictEqual(made.bookings.map((b) => b.start), ['2027-03-01T09:00', '2027-03-02T09:00', '2027-03-03T09:00']);
  assert.ok(made.bookings.every((b) => b.seriesId === made.seriesId));
});

test('a series is all or nothing', () => {
  const store = createStore();
  const blocker = createBooking(store, { room: 'Alder', owner: 'lee', start: '2027-03-03T09:30', end: '2027-03-03T10:30' });
  const made = series(store);
  assert.strictEqual(made.error, 'conflict');
  assert.deepStrictEqual(made.conflicts.map((b) => b.id), [blocker.booking.id]);
  assert.strictEqual(listBookings(store, 'Alder', '2027-03-01').length, 0);
});

test('bad recurrence is refused', () => {
  const store = createStore();
  assert.strictEqual(series(store, { every: 'month' }).error, 'bad-recurrence');
  assert.strictEqual(series(store, { count: 0 }).error, 'bad-recurrence');
});

test('a series can be cancelled from a time on', () => {
  const store = createStore();
  const made = series(store, { every: 'week' });
  assert.strictEqual(cancelSeries(store, made.seriesId, { from: '2027-03-08T09:00' }), 2);
  assert.strictEqual(listBookings(store, 'Alder', '2027-03-01').length, 1);
  assert.strictEqual(listBookings(store, 'Alder', '2027-03-08').length, 0);
});

test('an overnight booking blocks the next morning', () => {
  const store = createStore();
  createBooking(store, { room: 'Birch', owner: 'dana', start: '2027-03-05T22:00', end: '2027-03-06T02:00' });
  assert.strictEqual(createBooking(store, { room: 'Birch', owner: 'lee', start: '2027-03-06T01:00', end: '2027-03-06T03:00' }).error, 'conflict');
});
