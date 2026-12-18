#!/usr/bin/env node
const { parseLine } = require('../src/lines');
const { createInvoice, markPaid } = require('../src/invoice');
const storage = require('../src/storage');
const { summaryLine, detail, outstanding } = require('../src/report');
const { formatMoney } = require('../src/money');

const [command, ...args] = process.argv.slice(2);

function option(name) {
  const at = args.indexOf('--' + name);
  if (at === -1) return undefined;
  return args.splice(at, 2)[1];
}

if (command === 'create') {
  const region = option('tax');
  const discount = Number(option('discount') || 0);
  const [customer, ...lines] = args;
  const invoice = createInvoice(customer, lines.map(parseLine), { region, discount });
  console.log(detail(invoice));
} else if (command === 'list') {
  const invoices = storage.load();
  invoices.forEach((i) => console.log(summaryLine(i)));
  console.log(`outstanding ${formatMoney(outstanding(invoices))}`);
} else if (command === 'show') {
  console.log(detail(storage.load().find((i) => i.number === args[0])));
} else if (command === 'paid') {
  console.log(summaryLine(markPaid(args[0])));
} else {
  console.log('usage: invoice create|list|show|paid');
  process.exit(1);
}
