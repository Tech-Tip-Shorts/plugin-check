// Text output for the command line.
const { formatMoney } = require('./money');

function summaryLine(invoice) {
  const status = invoice.paid ? 'paid' : 'open';
  return `${invoice.number}  ${invoice.customer.padEnd(16)} ${formatMoney(invoice.total).padStart(10)}  ${status}`;
}

function detail(invoice) {
  const rows = invoice.lines.map((l) => `  ${String(l.qty).padStart(3)} x ${l.name.padEnd(18)} ${formatMoney(l.price * l.qty).padStart(10)}`);
  return [
    `${invoice.number} for ${invoice.customer}`,
    ...rows,
    `  subtotal ${formatMoney(invoice.subtotal)}`,
    invoice.discount ? `  discount -${formatMoney(invoice.discount)}` : null,
    `  tax      ${formatMoney(invoice.tax)}`,
    `  total    ${formatMoney(invoice.total)}`,
  ].filter(Boolean).join('\n');
}

function outstanding(invoices) {
  return invoices.filter((i) => !i.paid).reduce((sum, i) => sum + i.total, 0);
}

module.exports = { summaryLine, detail, outstanding };
