// Creating, cancelling and listing bookings.
const { parse, dayOf, minuteOfDay } = require('./time');
const { roomNamed } = require('./rooms');
const storage = require('./store');

function fail(error, conflicts = []) {
  return { ok: false, error, conflicts };
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function withinHours(room, start, end) {
  if (room.open === 0 && room.close === 24 * 60) return true;
  if (dayOf(start) !== dayOf(end - 1)) return false;
  return minuteOfDay(start) >= room.open && minuteOfDay(end - 1) < room.close;
}

function createBooking(store, { room, owner, start, end }) {
  const info = roomNamed(room);
  if (!info) return fail('unknown-room');
  const from = parse(start);
  const to = parse(end);
  if (from === null || to === null || to <= from) return fail('bad-time');
  if (!withinHours(info, from, to)) return fail('outside-hours');
  if (to - from > info.maxHours * 60) return fail('too-long');

  const nearby = storage.between(store, room, from, to);
  const conflicts = nearby.filter((b) => overlaps(from, to, parse(b.start), parse(b.end)));
  if (conflicts.length) return fail('conflict', conflicts);

  const booking = { id: store.nextId++, room, owner, start, end };
  return { ok: true, booking: storage.add(store, booking) };
}

function cancelBooking(store, id) {
  return storage.remove(store, id);
}

function listBookings(store, room, day) {
  return storage.onDay(store, room, day).filter((b) => dayOf(parse(b.start)) === day).sort((a, b) => parse(a.start) - parse(b.start));
}

module.exports = { createBooking, cancelBooking, listBookings };
