'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const config = require('../config');

function line(name, price, qty, hsn, gstRate) {
  return { name, sku: name, price, qty, hsn, gstRate };
}

function compare(order, expectedInvoice, expectedCheckout) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures, expectedInvoice);
  assert.deepEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    expectedCheckout
  );
}

test('CURRENT BEHAVIOUR: #1001 mixed 18% and 5% items without a coupon', () => {
  compare({
    id: 1001,
    coupon: '',
    items: [
      line('Packaged tea', 140, 2, '0902', 18),
      line('Toor dal', 165, 2, '0713', 5)
    ]
  }, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    cgst: 33.45,
    sgst: 33.45,
    total: 676.9,
    rows: [
      { name: 'Packaged tea', sku: 'Packaged tea', hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineDiscount: 0, taxable: 280, lineTax: 50.4 },
      { name: 'Toor dal', sku: 'Toor dal', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineDiscount: 0, taxable: 330, lineTax: 16.5 }
    ]
  }, { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 is applied before GST on discounted 5% lines', () => {
  compare({
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Rice', 640, 1, '1006', 5),
      line('Sunflower oil', 190, 2, '1512', 5)
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice', sku: 'Rice', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineDiscount: 64, taxable: 576, lineTax: 28.8 },
      { name: 'Sunflower oil', sku: 'Sunflower oil', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineDiscount: 38, taxable: 342, lineTax: 17.1 }
    ]
  }, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 respects the ₹150 cap before mixed-slab GST', () => {
  compare({
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Groundnut oil', 1120, 1, '1508', 5),
      line('Ghee', 1120, 1, '0405', 12)
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    cgst: 88.83,
    sgst: 88.82,
    total: 2267.65,
    rows: [
      { name: 'Groundnut oil', sku: 'Groundnut oil', hsn: '1508', qty: 1, price: 1120, gstPercent: 5, line: 1120, lineDiscount: 75, taxable: 1045, lineTax: 52.25 },
      { name: 'Ghee', sku: 'Ghee', hsn: '0405', qty: 1, price: 1120, gstPercent: 12, line: 1120, lineDiscount: 75, taxable: 1045, lineTax: 125.4 }
    ]
  }, { subtotal: 2240, discount: 150, tax: 177.65, total: 2267.65 });
});

test('CURRENT BEHAVIOUR: #1008 all 18% items without a coupon', () => {
  compare({
    id: 1008,
    coupon: '',
    items: [
      line('Packaged tea', 140, 1, '0902', 18),
      line('Kokum sherbet', 180, 2, '2106', 18)
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Packaged tea', sku: 'Packaged tea', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineDiscount: 0, taxable: 140, lineTax: 25.2 },
      { name: 'Kokum sherbet', sku: 'Kokum sherbet', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineDiscount: 0, taxable: 360, lineTax: 64.8 }
    ]
  }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('Invoice figures match checkout for #1004 HSN GST and capped SAVE10', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5,
    items: [
      line('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', null)
    ]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const originalMaxDiscount = config.coupons.SAVE10.maxDiscount;
  let figures;
  try {
    config.coupons.SAVE10.maxDiscount = 100;
    figures = invoice.computeInvoiceFigures(order);
  } finally {
    config.coupons.SAVE10.maxDiscount = originalMaxDiscount;
  }

  assert.deepEqual(figures, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    rows: [
      {
        name: 'Cold-Pressed Groundnut Oil 5L',
        sku: 'Cold-Pressed Groundnut Oil 5L',
        hsn: '1508',
        qty: 2,
        price: 1120,
        gstPercent: 5,
        line: 2240,
        lineDiscount: 150,
        taxable: 2090,
        lineTax: 104.5
      }
    ]
  });
});
