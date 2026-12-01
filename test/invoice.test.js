'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty, gstRate) {
  return { name, sku, hsn, price, qty, gstRate };
}

function checkBothCalculators(order, expectedInvoice, expectedBilled) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const billedFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceFigures, expectedInvoice);
  assert.equal(billedFigures.subtotal, expectedBilled.subtotal);
  assert.equal(billedFigures.discount, expectedBilled.discount);
  assert.equal(billedFigures.tax, expectedBilled.tax);
  assert.equal(billedFigures.total, expectedBilled.total);
}

test('CURRENT BEHAVIOUR: #1001-style 5% and 12% lines without a coupon', function () {
  const order = {
    coupon: '',
    items: [
      line('Staple item', 'GRN-001', '1006', 160, 1, 5),
      line('Ghee item', 'DRY-001', '0405', 450, 1, 12)
    ]
  };

  checkBothCalculators(order, {
    subtotal: 610,
    discount: 0,
    tax: 62,
    cgst: 31,
    sgst: 31,
    total: 672,
    rows: [
      { name: 'Staple item', sku: 'GRN-001', hsn: '1006', qty: 1, price: 160, gstPercent: 5, line: 160, lineTax: 8 },
      { name: 'Ghee item', sku: 'DRY-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  }, { subtotal: 610, discount: 0, tax: 62, total: 672 });
});

test('CURRENT BEHAVIOUR: #1002-style SAVE10 discount is applied proportionally before tax', function () {
  const order = {
    coupon: 'SAVE10',
    items: [
      line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1, 5),
      line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2, 5)
    ]
  };

  checkBothCalculators(order, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('CURRENT BEHAVIOUR: #1004-style SAVE10 is capped at 150 and applied before tax', function () {
  const order = {
    coupon: 'SAVE10',
    items: [
      line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2, 5)
    ]
  };

  checkBothCalculators(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: #1008-style all-18% lines without a coupon match pricing', function () {
  const order = {
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1, 18),
      line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2, 18)
    ]
  };

  checkBothCalculators(order, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('CURRENT BEHAVIOUR: invoice uses HSN GST and capped coupon discount before tax when gstRate is absent', function () {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ]
  };

  checkBothCalculators(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});
