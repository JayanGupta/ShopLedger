const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty, gstRate) {
  return { id, name, sku: 'TEST-' + id, hsn, price, qty, gstRate };
}

function checkCurrentInvoice(order, expected) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const actual = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total
  }, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total
  });
  assert.equal(actual.subtotal, expected.subtotal);
  assert.equal(actual.discount, expected.discount);
  assert.equal(actual.tax, expected.tax);
  assert.equal(actual.total, expected.total);
  assert.deepEqual(actual.rows.map(row => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })), expected.lines);
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without a coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      item(1, 'Rice', '1006', 640, 1, undefined),
      item(6, 'Ghee', '0405', 450, 1, undefined)
    ]
  };

  checkCurrentInvoice(order, {
    subtotal: 1090,
    discount: 0,
    tax: 86,
    total: 1176,
    lines: [{ gstPercent: 5, lineTax: 32 }, { gstPercent: 12, lineTax: 54 }]
  });
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item(1, 'Rice', '1006', 640, 1, undefined),
      item(4, 'Sunflower oil', '1512', 190, 2, undefined)
    ]
  };

  checkCurrentInvoice(order, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9,
    lines: [{ gstPercent: 5, lineTax: 28.8 }, { gstPercent: 5, lineTax: 17.1 }]
  });
});

test('CURRENT BEHAVIOUR: #1004 caps SAVE10 at ₹150 on ₹2,240', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [item(5, 'Groundnut oil', '1508', 1120, 2, undefined)]
  };

  checkCurrentInvoice(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5,
    lines: [{ gstPercent: 5, lineTax: 104.5 }]
  });
});

test('CURRENT BEHAVIOUR: #1008 has all 18% items and no coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      item(8, 'Tea', '0902', 140, 1, undefined),
      item(12, 'Sherbet', '2106', 180, 2, undefined)
    ]
  };

  checkCurrentInvoice(order, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590,
    lines: [{ gstPercent: 18, lineTax: 25.2 }, { gstPercent: 18, lineTax: 64.8 }]
  });
});

test('FIXED BEHAVIOUR: rendered #1002 invoice matches the checkout totals and GST lines', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    total: 963.9,
    items: [
      item(1, 'Rice', '1006', 640, 1, undefined),
      item(4, 'Sunflower oil', '1512', 190, 2, undefined)
    ]
  };
  const figures = invoice.computeInvoiceFigures(order);
  const rendered = invoice.render(order);

  assert.equal(figures.subtotal, 1020);
  assert.equal(figures.discount, 102);
  assert.equal(figures.tax, 45.9);
  assert.equal(figures.total, order.total);
  assert.deepEqual(figures.rows.map(row => row.lineTax), [28.8, 17.1]);
  assert.ok(rendered.includes('₹28.80'));
  assert.ok(rendered.includes('₹17.10'));
  assert.ok(rendered.includes('₹963.90'));
  assert.ok(!rendered.includes('Accountant Reconciliation Notice'));
});
