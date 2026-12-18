// The rooms. open and close are minutes after midnight; maxHours is the longest single booking.

const ROOMS = {
  Alder: { capacity: 4, open: 8 * 60, close: 18 * 60, maxHours: 4 },
  Birch: { capacity: 12, open: 0, close: 24 * 60, maxHours: 72 },
};

function roomNamed(name) {
  return Object.prototype.hasOwnProperty.call(ROOMS, name) ? ROOMS[name] : null;
}

module.exports = { ROOMS, roomNamed };
