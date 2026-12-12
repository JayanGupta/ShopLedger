const test = require('node:test');
const assert = require('node:assert').strict;
const { orders } = require('../data/db.json');
const { computeInvoiceFigures, render } = require('../lib/invoice');
const { computeTotals } = require('../lib/pricing');

const expectedLines = {
  1001: [[18, 50.40], [5, 16.50]],
  1002: [[5, 28.80], [5, 17.10]],
  1003: [[12, 27.30], [18, 22.05]],
  1004: [[5, 104.50]],
  1005: [[5, 30.40], [18, 61.56]],
  1006: [[12, 102.60], [18, 53.01]],
  1007: [[12, 108], [5, 19]],
  1008: [[18, 25.20], [18, 64.80]]
};

function figures({ subtotal, discount, tax, total }) {
  return { subtotal, discount, tax, total };
}

for (const [id, lines] of Object.entries(expectedLines)) {
  test('invoice agrees with billed order #' + id, () => {
    const order = orders.find(entry => entry.id === Number(id));
    assert.ok(order, 'saved order exists');
    const checkout = computeTotals(order.items, order.coupon);
    assert.deepEqual(figures(checkout), figures(order), 'checkout agrees with saved bill');
    assert.deepEqual(checkout.lines.map(line => [line.gstPercent, line.tax]), lines);

    const invoice = computeInvoiceFigures(order);
    assert.deepEqual(figures(invoice), figures(order), 'invoice agrees with saved bill');
    assert.deepEqual(invoice.rows.map(row => [row.gstPercent, row.lineTax]), lines);
    assert.equal(invoice.cgst, checkout.cgst);
    assert.equal(invoice.sgst, checkout.sgst);
  });
}

test('printable invoice shows both GST components, including the rounding remainder', () => {
  const order = orders.find(entry => entry.id === 1003);
  const html = render(order);
  assert.match(html, /<td>CGST<\/td><td class="r">₹24\.68<\/td>/);
  assert.match(html, /<td>SGST<\/td><td class="r">₹24\.67<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
