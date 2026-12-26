const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function check(order, expected, checkoutTotal) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.total, checkoutTotal);
  const { subtotal, discount, tax, cgst, sgst, total, rows } = printed;
  assert.deepEqual({ subtotal, discount, tax, cgst, sgst, total,
    lines: rows.map(row => [row.gstPercent, row.lineTax]) }, expected);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  check({ id: 1001, items: [item('1006', 100, 2), item('0405', 300, 1)], coupon: '' }, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546,
    lines: [[5, 10], [12, 36]]
  }, 546);
});

test('#1002 SAVE10 reduces taxable value', () => {
  check({ id: 1002, items: [item('0405', 300, 2, 12)], coupon: 'SAVE10' }, {
    subtotal: 600, discount: 60, tax: 64.8, cgst: 32.4, sgst: 32.4, total: 604.8,
    lines: [[12, 64.8]]
  }, 604.8);
});

test('#1004 SAVE10 caps the discount at ₹150', () => {
  check({ id: 1004, items: [item('0902', 560, 4)], coupon: 'SAVE10' }, {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
    lines: [[18, 376.2]]
  }, 2466.2);
});

test('#1008 all 18% without coupon', () => {
  check({ id: 1008, items: [item('0902', 140, 2), item('0901', 120, 1)], coupon: '' }, {
    subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472,
    lines: [[18, 50.4], [18, 21.6]]
  }, 472);
});

test('Mixed HSN lines match checkout after capped SAVE10', () => {
  const order = { items: [item('1006', 560, 2), item('0405', 1120, 1)], coupon: 'SAVE10' };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(row => [row.line, row.gstPercent, row.lineTax]),
    billed.lines.map(line => [line.gross, line.gstPercent, line.tax]));
});
