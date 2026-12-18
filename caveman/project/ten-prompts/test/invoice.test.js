const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
process.env.INVOICE_FILE = path.join(os.tmpdir(), `invoices-${process.pid}.json`);
const { totals, createInvoice, markPaid } = require('../src/invoice');
const { parseLine } = require('../src/lines');
const { nextNumber } = require('../src/numbering');
const storage = require('../src/storage');

test('totals apply the discount before tax', () => {
  const t = totals([{ name: 'widget', qty: 2, price: 19.99 }], { region: 'NY', discount: 0.1 });
  assert.deepStrictEqual(t, { subtotal: 39.98, discount: 4, tax: 3.19, total: 39.18 });
});

test('a line parses from name:qty:price', () => {
  assert.deepStrictEqual(parseLine('widget:2:19.99'), { name: 'widget', qty: 2, price: 19.99 });
});

test('numbers count up within a year', () => {
  assert.strictEqual(nextNumber([{ number: 'INV-2026-0007' }], new Date('2026-03-01')), 'INV-2026-0008');
});

test('an invoice is stored and can be marked paid', () => {
  storage.save([]);
  const invoice = createInvoice('acme', [{ name: 'widget', qty: 1, price: 5 }], {});
  assert.strictEqual(markPaid(invoice.number).paid, true);
});
