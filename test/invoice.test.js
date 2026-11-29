var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function totalsOnly(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

function computeBoth(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    billed: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without a coupon match billed figures', function () {
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { id: 7, sku: 'DRY-002', name: '12% item', price: 140, qty: 2, hsn: '0405', gstRate: 12 },
      { id: 2, sku: 'GRN-002', name: '5% item', price: 165, qty: 2, hsn: '0713', gstRate: 5 }
    ]
  };
  var result = computeBoth(order);

  assert.deepStrictEqual(totalsOnly(result.billed), {
    subtotal: 610,
    discount: 0,
    tax: 50.1,
    cgst: 25.05,
    sgst: 25.05,
    total: 660.1
  });
  assert.deepStrictEqual(result.invoice, {
    subtotal: 610,
    discount: 0,
    tax: 50.1,
    cgst: 25.05,
    sgst: 25.05,
    total: 660.1,
    rows: [
      { name: '12% item', sku: 'DRY-002', hsn: '0405', qty: 2, price: 140, gstPercent: 12, line: 280, lineTax: 33.6 },
      { name: '5% item', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  });
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 applies discount before tax and matches billed breakdown', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, sku: 'GRN-001', name: 'Rice 5kg', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { id: 4, sku: 'OIL-001', name: 'Sunflower Oil 1L', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
    ]
  };
  var result = computeBoth(order);

  assert.deepStrictEqual(totalsOnly(result.billed), {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9
  });
  assert.deepStrictEqual(result.invoice, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice 5kg', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 respects the 150 rupee cap and matches billed figures', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, sku: 'OIL-002', name: 'Groundnut Oil 5L', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
    ]
  };
  var result = computeBoth(order);

  assert.deepStrictEqual(totalsOnly(result.billed), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5
  });
  assert.deepStrictEqual(result.invoice, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
});

test('CURRENT BEHAVIOUR: #1008 all 18% items without a coupon match billed figures', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Masala Chai 250g', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet 750ml', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
    ]
  };
  var result = computeBoth(order);

  assert.deepStrictEqual(totalsOnly(result.billed), {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590
  });
  assert.deepStrictEqual(result.invoice, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
});

test('invoice figures match checkout for an HSN-only capped SAVE10 order', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, sku: 'OIL-002', name: 'Groundnut Oil 5L', price: 1120, qty: 2, hsn: '1508' }
    ]
  };
  var result = computeBoth(order);

  assert.deepStrictEqual(totalsOnly(result.invoice), totalsOnly(result.billed));
  assert.deepStrictEqual(
    result.invoice.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    }),
    result.billed.lines.map(function (line) {
      return { gstPercent: line.gstPercent, lineTax: line.tax };
    })
  );
});
