// Invoice maths. Amounts are plain numbers in dollars.

function lineTotal(item) {
  return item.price * item.qty;
}

function subtotal(items) {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
}

function total(items, { taxRate = 0 } = {}) {
  const sub = subtotal(items);
  const tax = sub * taxRate;
  return Math.floor((sub + tax) * 100) / 100;
}

function formatMoney(amount) {
  return '$' + amount.toFixed(2);
}

module.exports = { lineTotal, subtotal, total, formatMoney };
