const test = require('node:test');
const assert = require('node:assert');
const { lineTotal, subtotal, total, formatMoney } = require('../src/invoice');

test('line total multiplies price by quantity', () => {
  assert.strictEqual(lineTotal({ price: 4.5, qty: 2 }), 9);
});

test('quantity defaults to one', () => {
  assert.strictEqual(subtotal([{ price: 12 }, { price: 3, qty: 2 }]), 18);
});

test('total rounds to the nearest cent', () => {
  assert.strictEqual(total([{ price: 19.99, qty: 3 }], { taxRate: 0.0825 }), 64.92);
});

test('formats money with two decimals', () => {
  assert.strictEqual(formatMoney(64.9), '$64.90');
});
