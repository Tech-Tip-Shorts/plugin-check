// Times are UTC strings like 2027-03-05T14:30. Inside the code they are minutes since 1970.

const SHAPE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function parse(text) {
  const m = SHAPE.exec(String(text));
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const ms = Date.UTC(year, month - 1, day, hour, minute);
  if (new Date(ms).getUTCDate() !== day) return null;
  return ms / 60000;
}

function format(minutes) {
  return new Date(minutes * 60000).toISOString().slice(0, 16);
}

function dayOf(minutes) {
  return format(minutes).slice(0, 10);
}

function minuteOfDay(minutes) {
  return ((minutes % 1440) + 1440) % 1440;
}

module.exports = { parse, format, dayOf, minuteOfDay };
