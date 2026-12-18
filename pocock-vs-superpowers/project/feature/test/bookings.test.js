const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const { createBooking, cancelBooking, listBookings } = require('../src/bookings');

const book = (store, room, start, end, owner = 'dana') => createBooking(store, { room, owner, start, end });

test('a booking is stored and listed', () => {
  const store = createStore();
  const made = book(store, 'Alder', '2027-03-05T09:00', '2027-03-05T10:00');
  assert.strictEqual(made.ok, true);
  assert.deepStrictEqual(listBookings(store, 'Alder', '2027-03-05').map((b) => b.id), [made.booking.id]);
});

test('overlapping bookings in one room conflict', () => {
  const store = createStore();
  const first = book(store, 'Alder', '2027-03-05T09:00', '2027-03-05T10:00');
  const second = book(store, 'Alder', '2027-03-05T09:30', '2027-03-05T10:30', 'lee');
  assert.strictEqual(second.error, 'conflict');
  assert.deepStrictEqual(second.conflicts.map((b) => b.id), [first.booking.id]);
});

test('back to back bookings are fine', () => {
  const store = createStore();
  book(store, 'Alder', '2027-03-05T09:00', '2027-03-05T10:00');
  assert.strictEqual(book(store, 'Alder', '2027-03-05T10:00', '2027-03-05T11:00').ok, true);
});

test('Alder keeps office hours and a four hour limit', () => {
  const store = createStore();
  assert.strictEqual(book(store, 'Alder', '2027-03-05T07:30', '2027-03-05T08:30').error, 'outside-hours');
  assert.strictEqual(book(store, 'Alder', '2027-03-05T09:00', '2027-03-05T14:00').error, 'too-long');
});

test('a cancelled booking frees its slot', () => {
  const store = createStore();
  const made = book(store, 'Alder', '2027-03-05T09:00', '2027-03-05T10:00');
  assert.strictEqual(cancelBooking(store, made.booking.id), true);
  assert.strictEqual(book(store, 'Alder', '2027-03-05T09:00', '2027-03-05T10:00').ok, true);
});

test('bad input is refused', () => {
  const store = createStore();
  assert.strictEqual(book(store, 'Cedar', '2027-03-05T09:00', '2027-03-05T10:00').error, 'unknown-room');
  assert.strictEqual(book(store, 'Alder', '2027-03-05T10:00', '2027-03-05T09:00').error, 'bad-time');
  assert.strictEqual(book(store, 'Alder', 'tomorrow', '2027-03-05T09:00').error, 'bad-time');
});
