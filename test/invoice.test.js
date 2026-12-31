const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, hsn, price, qty, gstRate) {
  return { id, sku: 'TEST-' + id, name: 'Item ' + id, hsn, price, qty, gstRate };
}

const cases = [
  {
    id: 1001, coupon: '', items: [item(1, '1006', 640, 1), item(2, '0405', 260, 1)],
    checkout: [900, 0, 63.2, 963.2],
    printed: [900, 0, 63.2, 963.2], rows: [[5, 32], [12, 31.2]]
  },
  {
    id: 1002, coupon: 'SAVE10', items: [item(3, '1512', 510, 2)],
    checkout: [1020, 102, 45.9, 963.9],
    printed: [1020, 102, 45.9, 963.9], rows: [[5, 45.9]]
  },
  {
    id: 1004, coupon: 'SAVE10', items: [item(4, '1508', 1120, 2)],
    checkout: [2240, 150, 104.5, 2194.5],
    printed: [2240, 150, 104.5, 2194.5], rows: [[5, 104.5]]
  },
  {
    id: 1008, coupon: '', items: [item(5, '0901', 200, 2, 18), item(6, '0902', 150, 1)],
    checkout: [550, 0, 99, 649],
    printed: [550, 0, 99, 649], rows: [[18, 72], [18, 27]]
  }
];

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.total];
}

for (const order of cases) {
  test('CURRENT BEHAVIOUR: invoice figures for order #' + order.id, () => {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);
    assert.deepEqual(figures(checkout), order.checkout);
    assert.deepEqual(figures(printed), order.printed);
    assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), order.rows);
  });
}

for (const order of cases) {
  test('invoice matches checkout totals and line GST for order #' + order.id, () => {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);
    assert.deepEqual(figures(printed), figures(checkout));
    assert.deepEqual([printed.cgst, printed.sgst], [checkout.cgst, checkout.sgst]);
    assert.deepEqual(
      printed.rows.map(row => [row.line, row.gstPercent, row.lineTax]),
      checkout.lines.map(line => [line.gross, line.gstPercent, line.tax])
    );
  });
}
