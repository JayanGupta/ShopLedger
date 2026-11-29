'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty, gstRate) {
  return { name, sku, hsn, price, qty, gstRate };
}

function assertCurrentResults(order, expectedInvoice, expectedPricing) {
  const invoiceResult = invoice.computeInvoiceFigures(order);
  const pricingResult = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceResult, expectedInvoice);
  assert.deepEqual({
    subtotal: pricingResult.subtotal,
    discount: pricingResult.discount,
    tax: pricingResult.tax,
    cgst: pricingResult.cgst,
    sgst: pricingResult.sgst,
    total: pricingResult.total
  }, expectedPricing);
}

test('Correct behaviour: invoice uses HSN rates and capped SAVE10 before tax', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Rice', 'GRN-001', '1006', 640, 1),
      line('Ghee', 'DRY-001', '0405', 450, 1),
      line('Tea', 'BEV-001', '0902', 230, 5)
    ]
  };

  assertCurrentResults(order, {
    subtotal: 2240,
    discount: 150,
    tax: 273.38,
    cgst: 136.69,
    sgst: 136.69,
    total: 2363.38,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 29.86 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 50.38 },
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 5, price: 230, gstPercent: 18, line: 1150, lineTax: 193.14 }
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 273.38,
    cgst: 136.69,
    sgst: 136.69,
    total: 2363.38
  });

  const html = invoice.render(order);
  assert.ok(html.includes('Gross / Discount / Taxable'));
  assert.ok(html.includes('Discount: -₹42.86'));
  assert.ok(html.includes('Taxable: ₹597.14'));
  assert.ok(html.includes('Discount: -₹30.13'));
  assert.ok(html.includes('Taxable: ₹419.87'));
  assert.ok(html.includes('Discount: -₹77.01'));
  assert.ok(html.includes('Taxable: ₹1072.99'));
  assert.ok(html.indexOf('Coupon Discount (SAVE10)') < html.indexOf('CGST + SGST (Total GST)'));
});

test('CURRENT BEHAVIOUR: #1001 invoice figures for 5% and 12% items without a coupon', function () {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      line('Rice', 'GRN-001', '1006', 640, 1, 5),
      line('Ghee', 'DRY-001', '0405', 450, 1, 12)
    ]
  };

  assertCurrentResults(order, {
    subtotal: 1090,
    discount: 0,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  }, {
    subtotal: 1090,
    discount: 0,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176
  });
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 invoice uses checkout discount before GST', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Rice', 'GRN-001', '1006', 640, 1, 5),
      line('Sunflower Oil', 'OIL-001', '1512', 190, 2, 5)
    ]
  };

  assertCurrentResults(order, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9
  });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 invoice honors the ₹150 cap before GST', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Groundnut Oil', 'OIL-002', '1508', 1120, 2, 5)
    ]
  };

  assertCurrentResults(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: #1008 invoice figures match pricing for 18% items without a coupon', function () {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      line('Tea', 'BEV-001', '0902', 140, 1, 18),
      line('Kokum Sherbet', 'BEV-003', '2106', 180, 2, 18)
    ]
  };

  assertCurrentResults(order, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590
  });
});
