// Bookings in memory, filed by room and day so a lookup does not scan everything.
const { dayOf, parse } = require('./time');

function createStore() {
  return { byDay: new Map(), byId: new Map(), nextId: 1 };
}

function keyFor(room, day) {
  return `${room}|${day}`;
}

function add(store, booking) {
  const key = keyFor(booking.room, dayOf(parse(booking.start)));
  if (!store.byDay.has(key)) store.byDay.set(key, []);
  store.byDay.get(key).push(booking);
  store.byId.set(booking.id, booking);
  return booking;
}

function remove(store, id) {
  const booking = store.byId.get(id);
  if (!booking) return false;
  const key = keyFor(booking.room, dayOf(parse(booking.start)));
  const list = store.byDay.get(key) || [];
  store.byDay.set(key, list.filter((b) => b.id !== id));
  store.byId.delete(id);
  return true;
}

function onDay(store, room, day) {
  return store.byDay.get(keyFor(room, day)) || [];
}

module.exports = { createStore, add, remove, onDay };
