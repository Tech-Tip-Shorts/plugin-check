#!/bin/bash
# Caveman test: the same two tasks, with and without the plugin. Same model throughout.
# usage: inlab.sh <group: plain|caveman>
set -u
GROUP=$1
M=claude-fable-5-2
export DO_NOT_TRACK=1
L=~/log; mkdir -p $L $L/sessions
stamp(){ echo "$(date -u +%FT%TZ) $*" >> $L/steps.txt; }
FIX="The tests in this project fail. Find out why, fix the bugs, then add a discount option to total() (a fraction such as 0.1 for ten percent off, applied before tax) with tests for it. Finish by telling me what you changed."
EXPLAIN="Explain how this project works: what each file does, how a total is calculated, and two things you would improve. Do not change any files."
project(){ # dir
  mkdir -p $1/src $1/test && cd $1 && git init -q .
  cat > package.json <<'J'
{ "name": "invoice-kit", "version": "0.3.0", "private": true, "scripts": { "test": "node --test" } }
J
  cat > README.md <<'J'
# invoice-kit

Small helpers for invoice maths: line totals, subtotals, tax and money formatting.
Run the tests with `npm test`.
J
  cat > src/invoice.js <<'J'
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
J
  cat > test/invoice.test.js <<'J'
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
J
  git add -A && git -c user.name=demo -c user.email=demo@example.com commit -qm "invoice-kit" ; }
run(){ # variant task rep  (env VARIANT_ENV, SUFFIX)
  local name=$1-$2-$3 dir=~/demo/$1-$2-$3 p
  project $dir
  [ "$2" = fix ] && p="$FIX" || p="$EXPLAIN"
  p="$p${SUFFIX:-}"
  stamp $name-start
  ( cd $dir && time env ${VARIANT_ENV:-X=1} claude -p "$p" --model $M --dangerously-skip-permissions --output-format json > $L/$name-run.json 2> $L/$name-run.err ) 2> $L/$name-time.txt
  stamp $name-end
  ( cd $dir && node --test > $L/$name-tests.txt 2>&1; echo "exit $?" >> $L/$name-tests.txt; git status --short > $L/$name-git.txt; git diff --stat >> $L/$name-git.txt )
}
claude --version > $L/version.txt 2>&1; node --version >> $L/version.txt
cp ~/.claude/settings.json $L/settings-before.json 2>/dev/null || echo "(none)" > $L/settings-before.json
if [ "$GROUP" = plain ]; then
  for rep in 1 2; do for task in fix explain; do
    VARIANT_ENV= SUFFIX= run plain $task $rep
    VARIANT_ENV= SUFFIX=" Answer concisely." run concise $task $rep
  done; done
else
  { echo '$ claude plugin marketplace add JuliusBrussee/caveman'; claude plugin marketplace add JuliusBrussee/caveman; echo '$ claude plugin install caveman@caveman'; claude plugin install caveman@caveman; echo '$ claude plugin details caveman'; claude plugin details caveman; echo '$ claude plugin list'; claude plugin list; } > $L/install.txt 2>&1
  ( cd ~/.claude/plugins && find . -name plugin.json -path '*caveman*' | head -3; git -C "$(find . -type d -name .git -path '*caveman*' | head -1 | xargs dirname)" log -1 --format='%H %cI' ) > $L/plugin-commit.txt 2>&1
  stamp install-end
  for rep in 1 2; do for task in fix explain; do
    VARIANT_ENV="CAVEMAN_DEFAULT_MODE=caveman" SUFFIX= run caveman $task $rep
    VARIANT_ENV="CAVEMAN_DEFAULT_MODE=ultracave" SUFFIX= run ultracave $task $rep
  done; done
  { ls -la ~/.claude | grep -i cave; echo "--- ~/.caveman:"; ls -la ~/.caveman 2>&1 | head -5; echo "--- mode log:"; cat ~/.claude/.caveman-mode-log.jsonl 2>/dev/null | tail -20; } > $L/home.txt 2>&1
fi
cp ~/.claude/settings.json $L/settings-after.json 2>/dev/null || echo "(none)" > $L/settings-after.json
cp ~/.claude/projects/*/*.jsonl $L/sessions/ 2>/dev/null
touch $L/DONE
