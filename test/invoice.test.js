const test = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { name: 'Product ' + hsn, hsn, price, qty, gstRate };
}

function check(order, expected, billed) {
  const actual = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const amounts = ({ subtotal, discount, tax, cgst, sgst, total }) =>
    [subtotal, discount, tax, cgst, sgst, total];
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(actual), expected.amounts);
  assert.deepEqual(actual.rows.map(row => [row.gstPercent, row.lineTax]), expected.lines);
}

test('#1001 uses 5% and 12% HSN slabs', () => {
  check({ id: 1001, items: [item('1006', 100, 2), item('0405', 300, 1)], coupon: '' },
    { amounts: [500, 0, 46, 23, 23, 546], lines: [[5, 10], [12, 36]] },
    [500, 0, 46, 23, 23, 546]);
});

test('#1002 applies SAVE10 before GST', () => {
  check({ id: 1002, items: [item('0902', 250, 2, 18)], coupon: 'SAVE10' },
    { amounts: [500, 50, 81, 40.5, 40.5, 531], lines: [[18, 81]] },
    [500, 50, 81, 40.5, 40.5, 531]);
});

test('#1004 enforces SAVE10 cap', () => {
  check({ id: 1004, items: [item('0902', 280, 8)], coupon: 'SAVE10' },
    { amounts: [2240, 150, 376.2, 188.1, 188.1, 2466.2], lines: [[18, 376.2]] },
    [2240, 150, 376.2, 188.1, 188.1, 2466.2]);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without coupon', () => {
  check({ id: 1008, items: [item('0901', 100, 2), item('0902', 300, 1)], coupon: '' },
    { amounts: [500, 0, 90, 45, 45, 590], lines: [[18, 36], [18, 54]] },
    [500, 0, 90, 45, 45, 590]);
});

test('Mixed slabs and capped SAVE10 match checkout per line and in total', () => {
  const order = { items: [item('1006', 280, 4), item('0405', 560, 2)], coupon: 'SAVE10' };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax, row.line]),
    billed.lines.map(line => [line.gstPercent, line.tax, line.gross]));
});
