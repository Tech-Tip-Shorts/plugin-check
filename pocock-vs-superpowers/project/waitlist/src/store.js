// Bookings in memory, filed by room and day so a lookup does not scan everything.
const { dayOf, parse, format } = require('./time');

function createStore() {
  return { byDay: new Map(), byId: new Map(), nextId: 1, outbox: [] };
}

function keyFor(room, day) {
  return `${room}|${day}`;
}

// Every day a booking touches, so an overnight or multi-day booking is found from any of its days.
function daysOf(booking) {
  const days = [];
  const last = dayOf(parse(booking.end) - 1);
  for (let at = parse(booking.start); ; at += 1440) {
    const day = dayOf(at);
    days.push(day);
    if (day >= last) return days;
  }
}

function add(store, booking) {
  for (const day of daysOf(booking)) {
    const key = keyFor(booking.room, day);
    if (!store.byDay.has(key)) store.byDay.set(key, []);
    store.byDay.get(key).push(booking);
  }
  store.byId.set(booking.id, booking);
  return booking;
}

function remove(store, id) {
  const booking = store.byId.get(id);
  if (!booking) return false;
  for (const day of daysOf(booking)) {
    const key = keyFor(booking.room, day);
    store.byDay.set(key, (store.byDay.get(key) || []).filter((b) => b.id !== id));
  }
  store.byId.delete(id);
  return true;
}

function onDay(store, room, day) {
  return store.byDay.get(keyFor(room, day)) || [];
}

function between(store, room, from, to) {
  const found = new Map();
  for (const day of daysOf({ start: format(from), end: format(to) })) for (const b of onDay(store, room, day)) found.set(b.id, b);
  return [...found.values()];
}

module.exports = { createStore, add, remove, onDay, between };
