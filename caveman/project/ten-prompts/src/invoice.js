// Building and totalling invoices.
const { subtotal } = require('./lines');
const { taxOn } = require('./tax');
const { roundCents } = require('./money');
const { nextNumber } = require('./numbering');
const storage = require('./storage');

function totals(lines, { region, discount = 0 } = {}) {
  const sub = subtotal(lines);
  const discounted = sub * (1 - discount);
  const tax = taxOn(discounted, region);
  return { subtotal: roundCents(sub), discount: roundCents(sub - discounted), tax: roundCents(tax), total: roundCents(discounted + tax) };
}

function createInvoice(customer, lines, options = {}) {
  const invoice = {
    number: nextNumber(storage.load()),
    customer,
    lines,
    region: options.region || null,
    discount: options.discount || 0,
    createdAt: new Date().toISOString(),
    paid: false,
    ...totals(lines, options),
  };
  return storage.add(invoice);
}

function markPaid(number) {
  return storage.update(number, { paid: true, paidAt: new Date().toISOString() });
}

module.exports = { totals, createInvoice, markPaid };
