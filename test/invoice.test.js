const test = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const config = require('../config');

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function calculate(order) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  return {
    checkout: {
      ...amounts(billed),
      rates: billed.lines.map(line => line.gstPercent),
      lineTaxes: billed.lines.map(line => line.tax)
    },
    receipt: {
      ...amounts(printed),
      rates: printed.rows.map(row => row.gstPercent),
      lineTaxes: printed.rows.map(row => row.lineTax)
    }
  };
}

test('CURRENT BEHAVIOUR: #1001 uses the 5% and 12% HSN slabs', () => {
  const { checkout, receipt } = calculate({
    id: 1001,
    coupon: '',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 100, qty: 2 },
      { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 250, qty: 1 }
    ]
  });
  assert.deepEqual(checkout, {
    subtotal: 450, discount: 0, tax: 40, cgst: 20, sgst: 20, total: 490,
    rates: [5, 12], lineTaxes: [10, 30]
  });
  assert.deepEqual(receipt, checkout);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', () => {
  const { checkout, receipt } = calculate({
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 3, name: 'Sunflower oil', sku: 'OIL', hsn: '1512', price: 640, qty: 1 },
      { id: 4, name: 'Dal', sku: 'DAL', hsn: '0713', price: 190, qty: 2 }
    ]
  });
  assert.deepEqual(checkout, {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90,
    rates: [5, 5], lineTaxes: [28.80, 17.10]
  });
  assert.deepEqual(receipt, checkout);
});

test('CURRENT BEHAVIOUR: #1004 caps SAVE10 at Rs 150 on Rs 2240', () => {
  const { checkout, receipt } = calculate({
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ]
  });
  assert.deepEqual(checkout, {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50,
    rates: [5], lineTaxes: [104.50]
  });
  assert.deepEqual(receipt, checkout);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', () => {
  const { checkout, receipt } = calculate({
    id: 1008,
    coupon: '',
    items: [
      { id: 6, name: 'Tea', sku: 'TEA', hsn: '0902', gstRate: 18, price: 125, qty: 2 },
      { id: 7, name: 'Coffee', sku: 'COFFEE', hsn: '0901', price: 150, qty: 1 }
    ]
  });
  assert.deepEqual(checkout, {
    subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472,
    rates: [18, 18], lineTaxes: [45, 27]
  });
  assert.deepEqual(receipt, checkout);
});

test('invoice matches checkout for mixed HSN slabs, capped SAVE10 and an odd-paisa GST split', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 600, qty: 2 },
      { id: 2, name: 'Ghee', hsn: '0405', price: 800.08, qty: 1 }
    ]
  };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(amounts(billed), {
    subtotal: 2000.08, discount: 150, tax: 144.31, cgst: 72.16, sgst: 72.15, total: 1994.39
  });
  assert.equal(printed.discount, billed.discount, 'capped discount on the printed invoice');
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(printed.rows, [
    { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 2, price: 600, gstPercent: 5, line: 1200, lineTax: 55.50 },
    { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 800.08, gstPercent: 12, line: 800.08, lineTax: 88.81 }
  ]);
});

test('legacy #1004 preserves the billed discount and GST after the rules change', () => {
  const order = {
    id: 1004, items: [{ id: 5, name: 'Oil', hsn: '1508', price: 1120, qty: 2 }],
    coupon: 'SAVE10', subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50
  };
  const active = config.coupons.SAVE10.active;
  const slab = config.tax.hsnSlabs['1508'];
  try {
    config.coupons.SAVE10.active = false;
    config.tax.hsnSlabs['1508'] = 18;
    const result = invoice.computeInvoiceFigures(order);
    assert.deepEqual(amounts(result), {
      subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50
    });
    assert.equal(result.rows[0].gstPercent, 5);
    assert.equal(result.rows[0].lineTax, 104.50);
  } finally {
    config.tax.hsnSlabs['1508'] = slab;
    config.coupons.SAVE10.active = active;
  }
});

test('an unverifiable legacy tax breakdown prints the recorded bill and flags reconciliation', () => {
  const order = {
    id: 81, items: [{ id: 5, name: 'Oil', hsn: '1508', price: 100, qty: 1 }],
    subtotal: 100, discount: 0, tax: 9, total: 109
  };
  const bill = invoice.computeInvoiceFigures(order);
  assert.equal(bill.total, 109);
  assert.equal(bill.tax, 9);
  assert.equal(bill.rows[0].lineTax, null);
  assert.match(invoice.render(order), /line-level GST/i);
  assert.equal(require('../lib/reports').getGstReconciliation({ orders: [order] }).mismatchCount, 1);
});
