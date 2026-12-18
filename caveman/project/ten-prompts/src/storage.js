// Invoices live in one JSON file.
const fs = require('node:fs');
const path = require('node:path');

const FILE = process.env.INVOICE_FILE || path.join(__dirname, '..', 'data', 'invoices.json');

function load() {
  if (!fs.existsSync(FILE)) return [];
  return JSON.parse(fs.readFileSync(FILE, 'utf8'));
}

function save(invoices) {
  fs.writeFileSync(FILE, JSON.stringify(invoices, null, 2));
}

function add(invoice) {
  const invoices = load();
  invoices.push(invoice);
  save(invoices);
  return invoice;
}

function update(number, change) {
  const invoices = load();
  const invoice = invoices.find((i) => i.number === number);
  Object.assign(invoice, change);
  save(invoices);
  return invoice;
}

module.exports = { FILE, load, save, add, update };
