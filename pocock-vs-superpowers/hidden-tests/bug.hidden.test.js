// Acceptance tests for the bug task. Not shown to Claude; copied in after the run.
const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const { createBooking, cancelBooking } = require('../src/bookings');
const book = (store, room, start, end, owner = 'dana') => createBooking(store, { room, owner, start, end });

test('B1 the reported double booking is refused', () => {
  const s = createStore();
  const dana = book(s, 'Birch', '2027-03-05T22:00', '2027-03-06T02:00');
  const lee = book(s, 'Birch', '2027-03-06T01:00', '2027-03-06T03:00', 'lee');
  assert.strictEqual(lee.ok, false);
  assert.strictEqual(lee.error, 'conflict');
  assert.deepStrictEqual(lee.conflicts.map((b) => b.id), [dana.booking.id]);
});
test('B2 a three day booking blocks its middle day', () => {
  const s = createStore();
  book(s, 'Birch', '2027-03-05T10:00', '2027-03-08T10:00');
  assert.strictEqual(book(s, 'Birch', '2027-03-06T12:00', '2027-03-06T13:00', 'lee').error, 'conflict');
});
test('B3 a three day booking blocks its last morning', () => {
  const s = createStore();
  book(s, 'Birch', '2027-03-05T10:00', '2027-03-08T10:00');
  assert.strictEqual(book(s, 'Birch', '2027-03-08T09:00', '2027-03-08T11:00', 'lee').error, 'conflict');
});
test('B4 a new long booking is refused when a later day is taken', () => {
  const s = createStore();
  book(s, 'Birch', '2027-03-07T12:00', '2027-03-07T13:00');
  assert.strictEqual(book(s, 'Birch', '2027-03-05T10:00', '2027-03-08T10:00', 'lee').error, 'conflict');
});
test('B5 back to back after an overnight booking is allowed', () => {
  const s = createStore();
  book(s, 'Birch', '2027-03-05T22:00', '2027-03-06T02:00');
  assert.strictEqual(book(s, 'Birch', '2027-03-06T02:00', '2027-03-06T03:00', 'lee').ok, true);
});
test('B6 cancelling an overnight booking frees the next morning', () => {
  const s = createStore();
  const dana = book(s, 'Birch', '2027-03-05T22:00', '2027-03-06T02:00');
  assert.strictEqual(cancelBooking(s, dana.booking.id), true);
  assert.strictEqual(book(s, 'Birch', '2027-03-06T01:00', '2027-03-06T03:00', 'lee').ok, true);
});
test('B7 cancelling a three day booking frees its middle day', () => {
  const s = createStore();
  const dana = book(s, 'Birch', '2027-03-05T10:00', '2027-03-08T10:00');
  cancelBooking(s, dana.booking.id);
  assert.strictEqual(book(s, 'Birch', '2027-03-06T12:00', '2027-03-06T13:00', 'lee').ok, true);
});
test('B8 a conflict is reported once, not once per day', () => {
  const s = createStore();
  const dana = book(s, 'Birch', '2027-03-05T10:00', '2027-03-08T10:00');
  const lee = book(s, 'Birch', '2027-03-05T12:00', '2027-03-07T12:00', 'lee');
  assert.deepStrictEqual(lee.conflicts.map((b) => b.id), [dana.booking.id]);
});
test('B9 another room is not affected, and same day rules still hold', () => {
  const s = createStore();
  book(s, 'Birch', '2027-03-05T22:00', '2027-03-06T02:00');
  assert.strictEqual(book(s, 'Alder', '2027-03-06T09:00', '2027-03-06T10:00').ok, true);
  assert.strictEqual(book(s, 'Alder', '2027-03-06T09:30', '2027-03-06T10:30').error, 'conflict');
  assert.strictEqual(book(s, 'Alder', '2027-03-06T07:00', '2027-03-06T08:30').error, 'outside-hours');
});
test('B10 a month end overnight booking blocks the first of the month', () => {
  const s = createStore();
  book(s, 'Birch', '2027-01-31T23:00', '2027-02-01T01:00');
  assert.strictEqual(book(s, 'Birch', '2027-02-01T00:30', '2027-02-01T02:00', 'lee').error, 'conflict');
});
