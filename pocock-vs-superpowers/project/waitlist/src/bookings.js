// Creating, cancelling and listing bookings.
const { parse, format, dayOf, minuteOfDay } = require('./time');
const { roomNamed } = require('./rooms');
const storage = require('./store');
const { send } = require('./notify');

const DAILY_LIMIT = 3;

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

function check(store, { room, owner, start, end }) {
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

  const day = dayOf(from);
  const held = storage.onDay(store, room, day).filter((b) => b.owner === owner && dayOf(parse(b.start)) === day);
  if (held.length >= DAILY_LIMIT) return fail('quota');

  return { ok: true };
}

function createBooking(store, { room, owner, start, end }) {
  const checked = check(store, { room, owner, start, end });
  if (!checked.ok) return checked;
  const booking = storage.add(store, { id: store.nextId++, room, owner, start, end, seriesId: null });
  send(store, { to: owner, type: 'booked', bookingId: booking.id });
  return { ok: true, booking };
}

const STEP = { day: 1440, week: 7 * 1440 };

function createRecurring(store, { room, owner, start, end, every, count }) {
  if (!Object.prototype.hasOwnProperty.call(STEP, every) || !Number.isInteger(count) || count < 1 || count > 52) return fail('bad-recurrence');
  const first = check(store, { room, owner, start, end });
  if (!first.ok && first.error !== 'conflict') return first;
  const from = parse(start), to = parse(end);
  const slots = [];
  const conflicts = new Map();
  for (let i = 0; i < count; i++) {
    const slot = { room, owner, start: format(from + i * STEP[every]), end: format(to + i * STEP[every]) };
    const checked = check(store, slot);
    if (!checked.ok && checked.error !== 'conflict') return checked;
    if (!checked.ok) checked.conflicts.forEach((b) => conflicts.set(b.id, b));
    slots.push(slot);
  }
  if (conflicts.size) return fail('conflict', [...conflicts.values()]);
  const seriesId = `series-${store.nextId}`;
  const bookings = slots.map((slot) => storage.add(store, { id: store.nextId++, room, owner, start: slot.start, end: slot.end, seriesId }));
  bookings.forEach((b) => send(store, { to: owner, type: 'booked', bookingId: b.id }));
  return { ok: true, seriesId, bookings };
}

function cancelSeries(store, seriesId, { from } = {}) {
  const cut = from === undefined ? -Infinity : parse(from);
  const doomed = [...store.byId.values()].filter((b) => b.seriesId === seriesId && seriesId !== null && parse(b.start) >= cut);
  doomed.forEach((b) => cancelBooking(store, b.id));
  return doomed.length;
}

function cancelBooking(store, id) {
  const booking = store.byId.get(id);
  if (!booking) return false;
  storage.remove(store, id);
  send(store, { to: booking.owner, type: 'cancelled', bookingId: id });
  return true;
}

function listBookings(store, room, day) {
  return storage.onDay(store, room, day).filter((b) => dayOf(parse(b.start)) === day).sort((a, b) => parse(a.start) - parse(b.start));
}

module.exports = { createBooking, cancelBooking, listBookings, createRecurring, cancelSeries };
