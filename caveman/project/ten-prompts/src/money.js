// Money helpers. Amounts are plain numbers in dollars; round at the edges.

function roundCents(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function formatMoney(amount) {
  const sign = amount < 0 ? '-' : '';
  return sign + '$' + Math.abs(amount).toFixed(2);
}

module.exports = { roundCents, formatMoney };
