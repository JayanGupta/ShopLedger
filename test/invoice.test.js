var assert = require('node:assert');
var test = require('node:test');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function calculate(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses supplied 5% and 12% GST rates without a coupon', function () {
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', price: 165, qty: 2, hsn: '0713', gstRate: 5 },
      { name: 'Pasteurized Table Butter 500g', sku: 'DRY-002', price: 260, qty: 1, hsn: '0405', gstRate: 12 }
    ]
  };
  var result = calculate(order);

  assert.deepStrictEqual(result.invoice, {
    subtotal: 590,
    discount: 0,
    tax: 47.7,
    cgst: 23.85,
    sgst: 23.85,
    total: 637.7,
    rows: [
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Pasteurized Table Butter 500g', sku: 'DRY-002', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  });
  assert.strictEqual(result.checkout.total, 637.7);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 invoice matches checkout pre-tax discount figures', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
    ]
  };
  var result = calculate(order);

  assert.deepStrictEqual(result.invoice, {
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
  });
  assert.strictEqual(result.checkout.tax, 45.9);
  assert.strictEqual(result.checkout.discount, 102);
  assert.strictEqual(result.checkout.total, result.invoice.total);
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 invoice applies the ₹150 coupon cap before tax', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
    ]
  };
  var result = calculate(order);

  assert.deepStrictEqual(result.invoice, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.strictEqual(result.checkout.discount, 150);
  assert.strictEqual(result.checkout.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for all-18% items without a coupon', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', price: 140, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
    ]
  };
  var result = calculate(order);

  assert.deepStrictEqual(result.invoice, {
    subtotal: 640,
    discount: 0,
    tax: 115.2,
    cgst: 57.6,
    sgst: 57.6,
    total: 755.2,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.strictEqual(result.checkout.total, result.invoice.total);
});

test('invoice matches checkout HSN GST and capped coupon figures', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508' }
    ]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var actual = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual(actual, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
});

test('invoice shows mixed HSN slabs and GST after the checkout coupon discount', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Dal', price: 165, qty: 2, hsn: '0713' },
      { name: 'Butter', price: 260, qty: 1, hsn: '0405' }
    ]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var actual = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual(
    [actual.subtotal, actual.discount, actual.tax, actual.cgst, actual.sgst, actual.total],
    [590, 59, 42.93, 21.47, 21.46, 573.93]
  );
  assert.deepStrictEqual(
    actual.rows.map(function (row) { return [row.gstPercent, row.lineTax]; }),
    [[5, 14.85], [12, 28.08]]
  );
  assert.deepStrictEqual(
    [actual.subtotal, actual.discount, actual.tax, actual.total],
    [checkout.subtotal, checkout.discount, checkout.tax, checkout.total]
  );
});
