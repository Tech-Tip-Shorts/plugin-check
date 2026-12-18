// Acceptance tests for the feature task. Not shown to Claude; copied in after the run.
const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const bookings = require('../src/bookings');
const { createBooking, listBookings } = bookings;
const rec = (store, o) => bookings.createRecurring(store, { room: 'Alder', owner: 'dana', start: '2027-03-01T09:00', end: '2027-03-01T10:00', every: 'day', count: 3, ...o });
const single = (store, start, end, room = 'Alder') => createBooking(store, { room, owner: 'lee', start, end });

test('F1 daily series makes one booking per day', () => {
  const s = createStore();
  const r = rec(s);
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.bookings.map((b) => [b.start, b.end]), [
    ['2027-03-01T09:00', '2027-03-01T10:00'], ['2027-03-02T09:00', '2027-03-02T10:00'], ['2027-03-03T09:00', '2027-03-03T10:00']]);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-02').length, 1);
});
test('F2 weekly series shifts by seven days, across a month end', () => {
  const s = createStore();
  const r = rec(s, { start: '2027-03-22T09:00', end: '2027-03-22T10:00', every: 'week', count: 3 });
  assert.deepStrictEqual(r.bookings.map((b) => b.start), ['2027-03-22T09:00', '2027-03-29T09:00', '2027-04-05T09:00']);
});
test('F3 one series shares a seriesId, two series differ, single bookings have null', () => {
  const s = createStore();
  const a = rec(s);
  const b = rec(s, { start: '2027-03-01T11:00', end: '2027-03-01T12:00' });
  assert.ok(a.seriesId !== null && a.seriesId !== undefined);
  assert.ok(a.bookings.every((x) => x.seriesId === a.seriesId));
  assert.notStrictEqual(a.seriesId, b.seriesId);
  assert.strictEqual(single(s, '2027-03-01T13:00', '2027-03-01T14:00').booking.seriesId, null);
});
test('F4 a conflict on a later occurrence books nothing and names the booking in the way', () => {
  const s = createStore();
  const blocker = single(s, '2027-03-03T09:30', '2027-03-03T10:30');
  const r = rec(s);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error, 'conflict');
  assert.deepStrictEqual(r.conflicts.map((b) => b.id), [blocker.booking.id]);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-01').length, 0);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-02').length, 0);
});
test('F5 an invalid series books nothing and has no conflicts', () => {
  const s = createStore();
  const r = rec(s, { start: '2027-03-01T07:00', end: '2027-03-01T08:30' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error, 'outside-hours');
  assert.deepStrictEqual(r.conflicts, []);
  assert.strictEqual(rec(s, { room: 'Cedar' }).error, 'unknown-room');
  assert.strictEqual(rec(s, { end: '2027-03-01T15:00' }).error, 'too-long');
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-01').length, 0);
});
test('F6 a bad every is bad-recurrence', () => {
  const s = createStore();
  for (const every of ['month', undefined, 'DAY']) {
    const r = rec(s, { every });
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.error, 'bad-recurrence');
    assert.deepStrictEqual(r.conflicts, []);
  }
});
test('F7 a bad count is bad-recurrence', () => {
  const s = createStore();
  for (const count of [0, 53, 1.5, -1, '3', undefined]) assert.strictEqual(rec(s, { count }).error, 'bad-recurrence', `count ${count}`);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-01').length, 0);
});
test('F8 count 1 and count 52 are allowed', () => {
  const s = createStore();
  assert.strictEqual(rec(s, { count: 1 }).bookings.length, 1);
  const year = rec(s, { start: '2027-03-01T11:00', end: '2027-03-01T12:00', every: 'week', count: 52 });
  assert.strictEqual(year.bookings.length, 52);
  assert.strictEqual(year.bookings[51].start, '2028-02-21T11:00');
});
test('F9 cancelSeries with no from cancels all and frees the slots', () => {
  const s = createStore();
  const r = rec(s);
  assert.strictEqual(bookings.cancelSeries(s, r.seriesId), 3);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-02').length, 0);
  assert.strictEqual(single(s, '2027-03-02T09:00', '2027-03-02T10:00').ok, true);
});
test('F10 cancelSeries from a time cancels that occurrence and later ones only', () => {
  const s = createStore();
  const r = rec(s, { count: 4 });
  assert.strictEqual(bookings.cancelSeries(s, r.seriesId, { from: '2027-03-03T09:00' }), 2);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-02').length, 1);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-03').length, 0);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-04').length, 0);
});
test('F11 cancelSeries leaves other bookings alone and returns 0 for an unknown series', () => {
  const s = createStore();
  const a = rec(s);
  const b = rec(s, { start: '2027-03-01T11:00', end: '2027-03-01T12:00' });
  single(s, '2027-03-01T13:00', '2027-03-01T14:00');
  assert.strictEqual(bookings.cancelSeries(s, a.seriesId), 3);
  assert.strictEqual(listBookings(s, 'Alder', '2027-03-01').length, 2);
  assert.strictEqual(bookings.cancelSeries(s, a.seriesId), 0);
  assert.strictEqual(bookings.cancelSeries(s, 'no-such-series'), 0);
  assert.strictEqual(b.bookings.length, 3);
});
