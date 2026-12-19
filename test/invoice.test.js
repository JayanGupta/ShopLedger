const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function checkOrder(order, billed, printed) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(checkout[key], billed[key], 'checkout ' + key);
    assert.equal(figures[key], printed[key], 'invoice ' + key);
  }
  assert.deepEqual(checkout.lines.map(line => [line.gstPercent, line.tax]), billed.lines);
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), printed.lines);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  const order = {
    id: 1001, coupon: '',
    items: [
      { name: 'Dal', price: 165, qty: 2, hsn: '0713' },
      { name: 'Ghee', price: 280, qty: 1, hsn: '0405' }
    ]
  };
  const expected = {
    subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10,
    lines: [[5, 16.50], [12, 33.60]]
  };
  checkOrder(order, expected, expected);
});

test('#1002 applies SAVE10 before 5% GST', () => {
  const order = {
    id: 1002, coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 510, qty: 2, hsn: '1006' }]
  };
  const expected = {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90,
    lines: [[5, 45.90]]
  };
  checkOrder(order, expected, expected);
});

test('#1004 caps SAVE10 at ₹150', () => {
  const order = {
    id: 1004, coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }]
  };
  const expected = {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50,
    lines: [[5, 104.50]]
  };
  checkOrder(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', () => {
  const order = {
    id: 1008, coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 2, hsn: '0902' },
      { name: 'Coffee', price: 220, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  };
  const expected = {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    lines: [[18, 50.40], [18, 39.60]]
  };
  checkOrder(order, expected, expected);
});

test('Capped SAVE10 is allocated across mixed HSN slabs before GST', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Oil', sku: 'OIL', hsn: '1508', price: 1120, qty: 2 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 560, qty: 1 }
    ]
  };
  const expected = {
    subtotal: 2800, discount: 150, tax: 169.60, cgst: 84.80, sgst: 84.80, total: 2819.60,
    lines: [[5, 106], [12, 63.60]]
  };
  checkOrder(order, expected, expected);
});
