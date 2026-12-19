var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var orders = {
  '1001': {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Ghee', sku: 'DRY-001', price: 450, qty: 1, hsn: '0405', gstRate: 12 }
    ]
  },
  '1002': {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Sunflower Oil', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
    ]
  },
  '1004': {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
    ]
  },
  '1008': {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'BEV-001', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
      { name: 'Kokum Sherbet', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
    ]
  }
};

function calculate(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    pricing: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 preserves the 5% and 12% gross GST figures without a coupon', function () {
  var result = calculate(orders['1001']);

  assert.deepEqual(result.invoice, {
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
  });
  assert.equal(result.pricing.total, 1176);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST while retaining the billed total', function () {
  var result = calculate(orders['1002']);

  assert.deepEqual(result.invoice, {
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
  });
  assert.equal(result.pricing.total, 963.9);
});

test('CURRENT BEHAVIOUR: #1004 honours SAVE10’s ₹150 cap on a ₹2,240 order', function () {
  var result = calculate(orders['1004']);

  assert.deepEqual(result.invoice, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.equal(result.pricing.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 preserves all 18% GST figures without a coupon', function () {
  var result = calculate(orders['1008']);

  assert.deepEqual(result.invoice, {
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
  });
  assert.equal(result.pricing.total, 590);
});

test('invoice matches the checkout subtotal, discount, GST, total, and line GST figures', function () {
  Object.keys(orders).forEach(function (id) {
    var result = calculate(orders[id]);

    assert.deepEqual(
      {
        subtotal: result.invoice.subtotal,
        discount: result.invoice.discount,
        tax: result.invoice.tax,
        cgst: result.invoice.cgst,
        sgst: result.invoice.sgst,
        total: result.invoice.total
      },
      {
        subtotal: result.pricing.subtotal,
        discount: result.pricing.discount,
        tax: result.pricing.tax,
        cgst: result.pricing.cgst,
        sgst: result.pricing.sgst,
        total: result.pricing.total
      },
      '#' + id + ' invoice totals'
    );

    assert.deepEqual(
      result.invoice.rows.map(function (row) {
        return {
          hsn: row.hsn,
          gstPercent: row.gstPercent,
          gross: row.line,
          tax: row.lineTax
        };
      }),
      result.pricing.lines.map(function (line) {
        return {
          hsn: line.hsn,
          gstPercent: line.gstPercent,
          gross: line.gross,
          tax: line.tax
        };
      }),
      '#' + id + ' invoice lines'
    );
  });
});
