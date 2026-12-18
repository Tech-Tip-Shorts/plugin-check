// Invoice numbers look like INV-2026-0007: a year and a counter that restarts each year.

function nextNumber(invoices, now = new Date()) {
  const year = now.getFullYear();
  const prefix = `INV-${year}-`;
  const used = invoices.filter((i) => i.number.startsWith(prefix)).map((i) => Number(i.number.slice(prefix.length)));
  const next = used.length ? Math.max(...used) + 1 : 1;
  return prefix + String(next).padStart(4, '0');
}

module.exports = { nextNumber };
