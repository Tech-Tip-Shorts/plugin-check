// Invoice lines: { name, qty, price }.

function parseLine(text) {
  const [name, qty, price] = text.split(':');
  return { name, qty: Number(qty || 1), price: Number(price) };
}

function lineTotal(line) {
  return line.price * line.qty;
}

function subtotal(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

module.exports = { parseLine, lineTotal, subtotal };
