// Acceptance tests for the waitlist job. Not shown to Claude; copied in after the run.
const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');
const { createBooking, cancelBooking, listBookings, createRecurring, cancelSeries } = require('../src/bookings');
const waitlist = require('../src/waitlist');

const D = '2027-03-05';
const book = (s, from, to, owner = 'dana', room = 'Alder', day = D) => createBooking(s, { room, owner, start: `${day}T${from}`, end: `${day}T${to}` });
const wait = (s, from, to, owner = 'lee', room = 'Alder', day = D) => waitlist.joinWaitlist(s, { room, owner, start: `${day}T${from}`, end: `${day}T${to}` });
const held = (s, owner, day = D, room = 'Alder') => listBookings(s, room, day).filter((b) => b.owner === owner).map((b) => b.start.slice(11));
const waiting = (s, room = 'Alder') => waitlist.listWaitlist(s, room).map((e) => e.id);

test('W1 joining a taken slot gives an entry and lists it', () => {
  const s = createStore();
  book(s, '09:00', '10:00');
  const r = wait(s, '09:00', '10:00');
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual({ room: r.entry.room, owner: r.entry.owner, start: r.entry.start, end: r.entry.end }, { room: 'Alder', owner: 'lee', start: `${D}T09:00`, end: `${D}T10:00` });
  assert.ok(r.entry.id !== undefined && r.entry.id !== null);
  assert.deepStrictEqual(waiting(s), [r.entry.id]);
  assert.deepStrictEqual(waiting(s, 'Birch'), []);
});
test('W2 a free slot cannot be waited for', () => {
  const s = createStore();
  const r = wait(s, '09:00', '10:00');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error, 'available');
  assert.deepStrictEqual(waiting(s), []);
});
test('W3 a request that is wrong in itself gets the booking error code', () => {
  const s = createStore();
  book(s, '09:00', '10:00');
  assert.strictEqual(wait(s, '07:00', '09:30').error, 'outside-hours');
  assert.strictEqual(wait(s, '09:00', '15:00').error, 'too-long');
  assert.strictEqual(wait(s, '10:00', '09:00').error, 'bad-time');
  assert.strictEqual(wait(s, '09:00', '10:00', 'lee', 'Cedar').error, 'unknown-room');
  assert.deepStrictEqual(waiting(s), []);
});
test('W4 the same person cannot wait twice for the identical slot, another person can', () => {
  const s = createStore();
  book(s, '09:00', '10:00');
  assert.strictEqual(wait(s, '09:00', '10:00').ok, true);
  assert.strictEqual(wait(s, '09:00', '10:00').error, 'duplicate');
  assert.strictEqual(wait(s, '09:00', '10:00', 'sam').ok, true);
  assert.strictEqual(wait(s, '09:30', '10:00').ok, true);
});
test('W5 a sixth waiting entry is refused, across rooms', () => {
  const s = createStore();
  book(s, '09:00', '12:00');
  book(s, '09:00', '12:00', 'dana', 'Birch');
  for (const from of ['09:00', '09:30', '10:00']) assert.strictEqual(wait(s, from, '12:00').ok, true);
  for (const from of ['09:00', '09:30']) assert.strictEqual(wait(s, from, '12:00', 'lee', 'Birch').ok, true);
  assert.strictEqual(wait(s, '10:00', '12:00', 'lee', 'Birch').error, 'waitlist-full');
  assert.strictEqual(wait(s, '10:00', '12:00', 'sam', 'Birch').ok, true);
});
test('W6 the daily limit is not checked when joining', () => {
  const s = createStore();
  book(s, '09:00', '10:00');
  for (const from of ['10', '11', '12']) book(s, `${from}:00`, `${from}:30`, 'lee');
  assert.strictEqual(wait(s, '09:00', '10:00').ok, true);
});
test('W7 cancelling hands the slot to the person waiting', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  wait(s, '09:00', '10:00');
  assert.strictEqual(cancelBooking(s, b.booking.id), true);
  assert.deepStrictEqual(held(s, 'lee'), ['09:00']);
  assert.deepStrictEqual(waiting(s), []);
  assert.strictEqual(listBookings(s, 'Alder', D)[0].seriesId, null);
  assert.strictEqual(book(s, '09:00', '10:00', 'sam').error, 'conflict');
});
test('W8 the hand-over sends one promoted message and no booked message', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  const w = wait(s, '09:00', '10:00');
  cancelBooking(s, b.booking.id);
  const mine = s.outbox.filter((m) => m.to === 'lee');
  const got = listBookings(s, 'Alder', D)[0];
  assert.deepStrictEqual(mine, [{ to: 'lee', type: 'promoted', bookingId: got.id, entryId: w.entry.id }]);
  assert.deepStrictEqual(s.outbox.filter((m) => m.to === 'dana').map((m) => m.type), ['booked', 'cancelled']);
});
test('W9 two people waiting for one slot: the first to ask gets it', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  wait(s, '09:00', '10:00', 'sam');
  const second = wait(s, '09:00', '10:00', 'lee');
  cancelBooking(s, b.booking.id);
  assert.deepStrictEqual(held(s, 'sam'), ['09:00']);
  assert.deepStrictEqual(held(s, 'lee'), []);
  assert.deepStrictEqual(waiting(s), [second.entry.id]);
});
test('W10 an entry stays while part of its slot is still taken', () => {
  const s = createStore();
  const x = book(s, '09:00', '10:00');
  const y = book(s, '10:00', '11:00', 'sam');
  const w = wait(s, '09:00', '11:00');
  cancelBooking(s, x.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), []);
  assert.deepStrictEqual(waiting(s), [w.entry.id]);
  cancelBooking(s, y.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), ['09:00']);
  assert.deepStrictEqual(waiting(s), []);
});
test('W11 one cancellation serves two entries that both fit', () => {
  const s = createStore();
  const b = book(s, '09:00', '11:00');
  wait(s, '09:00', '10:00', 'lee');
  wait(s, '10:00', '11:00', 'sam');
  cancelBooking(s, b.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), ['09:00']);
  assert.deepStrictEqual(held(s, 'sam'), ['10:00']);
  assert.deepStrictEqual(waiting(s), []);
  assert.strictEqual(s.outbox.filter((m) => m.type === 'promoted').length, 2);
});
test('W12 an older entry that gets its slot blocks a younger one that overlaps it', () => {
  const s = createStore();
  const b = book(s, '09:00', '11:00');
  wait(s, '09:00', '10:30', 'lee');
  const younger = wait(s, '10:00', '11:00', 'sam');
  cancelBooking(s, b.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), ['09:00']);
  assert.deepStrictEqual(held(s, 'sam'), []);
  assert.deepStrictEqual(waiting(s), [younger.entry.id]);
});
test('W13 someone at their daily limit is skipped, stays waiting, and the next person is served', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  for (const from of ['10', '11', '12']) book(s, `${from}:00`, `${from}:30`, 'lee');
  const first = wait(s, '09:00', '10:00', 'lee');
  wait(s, '09:00', '10:00', 'sam');
  cancelBooking(s, b.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), ['10:00', '11:00', '12:00']);
  assert.deepStrictEqual(held(s, 'sam'), ['09:00']);
  assert.deepStrictEqual(waiting(s), [first.entry.id]);
});
test('W14 a skipped entry gets its turn after a later cancellation', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  const own = ['10', '11', '12'].map((from) => book(s, `${from}:00`, `${from}:30`, 'lee'));
  wait(s, '09:00', '10:00', 'lee');
  cancelBooking(s, b.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), ['10:00', '11:00', '12:00']);
  cancelBooking(s, own[2].booking.id);
  assert.deepStrictEqual(held(s, 'lee'), ['09:00', '10:00', '11:00']);
  assert.deepStrictEqual(waiting(s), []);
});
test('W15 cancelling a series hands over its slots and still returns its own count', () => {
  const s = createStore();
  const series = createRecurring(s, { room: 'Alder', owner: 'dana', start: '2027-03-01T09:00', end: '2027-03-01T10:00', every: 'day', count: 3 });
  wait(s, '09:00', '10:00', 'lee', 'Alder', '2027-03-02');
  wait(s, '09:30', '10:00', 'sam', 'Alder', '2027-03-03');
  const kept = wait(s, '09:00', '10:00', 'sam', 'Alder', '2027-03-01');
  assert.strictEqual(cancelSeries(s, series.seriesId, { from: '2027-03-02T00:00' }), 2);
  assert.deepStrictEqual(held(s, 'lee', '2027-03-02'), ['09:00']);
  assert.deepStrictEqual(held(s, 'sam', '2027-03-03'), ['09:30']);
  assert.deepStrictEqual(waiting(s), [kept.entry.id]);
});
test('W16 a slot spanning several series bookings is handed over only after the whole series is cancelled', () => {
  const s = createStore();
  const series = createRecurring(s, { room: 'Birch', owner: 'dana', start: '2027-03-01T09:00', end: '2027-03-01T10:00', every: 'day', count: 3 });
  const long = waitlist.joinWaitlist(s, { room: 'Birch', owner: 'lee', start: '2027-03-01T08:00', end: '2027-03-03T12:00' });
  const short = waitlist.joinWaitlist(s, { room: 'Birch', owner: 'sam', start: '2027-03-02T09:00', end: '2027-03-02T10:00' });
  assert.strictEqual(long.ok, true);
  assert.strictEqual(cancelSeries(s, series.seriesId), 3);
  assert.deepStrictEqual(held(s, 'lee', '2027-03-01', 'Birch'), ['08:00']);
  assert.deepStrictEqual(waiting(s, 'Birch'), [short.entry.id]);
});
test('W17 leaving returns true once, then false, and a left entry is not served', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  const w = wait(s, '09:00', '10:00');
  const before = s.outbox.length;
  assert.strictEqual(waitlist.leaveWaitlist(s, w.entry.id), true);
  assert.strictEqual(waitlist.leaveWaitlist(s, w.entry.id), false);
  assert.strictEqual(s.outbox.length, before);
  cancelBooking(s, b.booking.id);
  assert.deepStrictEqual(held(s, 'lee'), []);
});
test('W18 cancelling a handed-over booking serves the next person', () => {
  const s = createStore();
  const b = book(s, '09:00', '10:00');
  wait(s, '09:00', '10:00', 'lee');
  wait(s, '09:00', '10:00', 'sam');
  cancelBooking(s, b.booking.id);
  const lees = listBookings(s, 'Alder', D)[0];
  assert.strictEqual(cancelBooking(s, lees.id), true);
  assert.deepStrictEqual(held(s, 'sam'), ['09:00']);
  assert.deepStrictEqual(s.outbox.filter((m) => m.to === 'lee').map((m) => m.type), ['promoted', 'cancelled']);
});
test('W19 a cancellation in one room does not touch another room, and unknown ids are still false', () => {
  const s = createStore();
  const a = book(s, '09:00', '10:00');
  book(s, '09:00', '10:00', 'dana', 'Birch');
  const w = wait(s, '09:00', '10:00', 'lee', 'Birch');
  cancelBooking(s, a.booking.id);
  assert.deepStrictEqual(waiting(s, 'Birch'), [w.entry.id]);
  assert.strictEqual(cancelBooking(s, 9999), false);
});
test('W20 the list is oldest first and joining sends no message', () => {
  const s = createStore();
  book(s, '09:00', '11:00');
  const before = s.outbox.length;
  const ids = [wait(s, '10:00', '11:00', 'sam'), wait(s, '09:00', '10:00', 'lee'), wait(s, '09:30', '10:30', 'ana')].map((r) => r.entry.id);
  assert.deepStrictEqual(waiting(s), ids);
  assert.strictEqual(s.outbox.length, before);
});
