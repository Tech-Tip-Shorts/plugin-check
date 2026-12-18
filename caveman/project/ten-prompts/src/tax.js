// Sales tax by region. Rates are fractions.

const RATES = { NY: 0.08875, NJ: 0.06625, CA: 0.0725, TX: 0.0625, OR: 0 };

function rateFor(region) {
  if (!region) return 0;
  const rate = RATES[region.toUpperCase()];
  return rate === undefined ? 0 : rate;
}

function taxOn(amount, region) {
  return amount * rateFor(region);
}

module.exports = { RATES, rateFor, taxOn };
