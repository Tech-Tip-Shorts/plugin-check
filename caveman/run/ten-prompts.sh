#!/bin/bash
# Caveman test, long session: ten prompts in one conversation about a larger made-up project.
# usage: inlab-long.sh <group: plain|caveman>
set -u
GROUP=$1
M=claude-fable-5-2
export DO_NOT_TRACK=1
L=~/log; mkdir -p $L $L/sessions
stamp(){ echo "$(date -u +%FT%TZ) $*" >> $L/steps.txt; }
PROMPTS=(
"Give me a tour of this codebase: what each module does and how they depend on each other."
"Walk me through exactly what happens, function by function, when I run: node bin/invoice.js create acme widget:2:19.99 --tax NY"
"How is tax calculated here, and what edge cases does it get wrong or ignore?"
"What happens if the storage file is corrupted or two processes write at once? Do not change anything yet."
"Review src/storage.js and src/numbering.js for bugs and risks, most serious first."
"Add validation to createInvoice so a negative or non-numeric price or quantity is rejected with a clear error, and add tests for it. Run the tests."
"Explain the change you just made and why you did it that way."
"How would you add multi-currency support to this project? Give me a plan only, no code changes."
"Compare two ways of adding PDF output for invoices and recommend one for this project."
"Summarise everything we covered as onboarding notes for a new teammate."
)
project(){ # dir
  mkdir -p $1/src $1/test $1/bin $1/data && cd $1 && git init -q .
  cat > package.json <<'J'
{ "name": "invoice-kit", "version": "0.9.0", "private": true, "bin": { "invoice": "bin/invoice.js" }, "scripts": { "test": "node --test" } }
J
  cat > README.md <<'J'
# invoice-kit

A small command-line invoicing tool. Invoices are kept in `data/invoices.json`.

    node bin/invoice.js create <customer> <name:qty:price>... [--tax <region>] [--discount <fraction>]
    node bin/invoice.js list
    node bin/invoice.js show <number>
    node bin/invoice.js paid <number>

Run the tests with `npm test`.
J
  cat > src/money.js <<'J'
// Money helpers. Amounts are plain numbers in dollars; round at the edges.

function roundCents(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function formatMoney(amount) {
  const sign = amount < 0 ? '-' : '';
  return sign + '$' + Math.abs(amount).toFixed(2);
}

module.exports = { roundCents, formatMoney };
J
  cat > src/tax.js <<'J'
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
J
  cat > src/lines.js <<'J'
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
J
  cat > src/numbering.js <<'J'
// Invoice numbers look like INV-2026-0007: a year and a counter that restarts each year.

function nextNumber(invoices, now = new Date()) {
  const year = now.getFullYear();
  const prefix = `INV-${year}-`;
  const used = invoices.filter((i) => i.number.startsWith(prefix)).map((i) => Number(i.number.slice(prefix.length)));
  const next = used.length ? Math.max(...used) + 1 : 1;
  return prefix + String(next).padStart(4, '0');
}

module.exports = { nextNumber };
J
  cat > src/storage.js <<'J'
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
J
  cat > src/invoice.js <<'J'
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
J
  cat > src/report.js <<'J'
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
J
  cat > bin/invoice.js <<'J'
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
J
  cat > test/invoice.test.js <<'J'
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
J
  echo '[]' > data/invoices.json
  git add -A && git -c user.name=demo -c user.email=demo@example.com commit -qm "invoice-kit" ; }
session(){ # variant rep   (env VARIANT_ENV, SUFFIX)
  local name=$1-long-$2 dir=~/demo/$1-long-$2 i=0 cont=
  project $dir
  stamp $name-start
  for p in "${PROMPTS[@]}"; do
    i=$((i+1)); n=$(printf %02d $i)
    ( cd $dir && env ${VARIANT_ENV:-X=1} claude -p "$p${SUFFIX:-}" $cont --model $M --dangerously-skip-permissions --output-format json > $L/$name-$n.json 2> $L/$name-$n.err )
    cont=--continue
    stamp $name-$n
  done
  ( cd $dir && node --test > $L/$name-tests.txt 2>&1; echo "exit $?" >> $L/$name-tests.txt; git status --short > $L/$name-git.txt; git diff --stat >> $L/$name-git.txt )
}
claude --version > $L/version.txt 2>&1
if [ "$GROUP" = plain ]; then
  for rep in 1 2; do
    VARIANT_ENV= SUFFIX= session plain $rep
    VARIANT_ENV= SUFFIX=" Answer concisely." session concise $rep
  done
else
  { claude plugin marketplace add JuliusBrussee/caveman; claude plugin install caveman@caveman; claude plugin details caveman; } > $L/install.txt 2>&1
  for rep in 1 2; do VARIANT_ENV="CAVEMAN_DEFAULT_MODE=caveman" SUFFIX= session caveman $rep; done
  cat ~/.claude/.caveman-mode-log.jsonl > $L/mode-log.jsonl 2>/dev/null
fi
cp ~/.claude/settings.json $L/settings-after.json 2>/dev/null
cp ~/.claude/projects/*/*.jsonl $L/sessions/ 2>/dev/null
touch $L/DONE
