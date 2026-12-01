var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function invoiceSnapshot(figures) {
  var { rows, ...totals } = figures;
  return {
    ...totals,
    lines: rows.map(function (row) {
      return { hsn: row.hsn, gstPercent: row.gstPercent, gross: row.line, tax: row.lineTax };
    })
  };
}

// Use synthetic order lines. An omitted rate mirrors lines that carry HSN alone.
test('CURRENT BEHAVIOUR: #1001 uses the 5% and 12% HSN slabs on the invoice', function () {
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 320, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 200, qty: 1, hsn: '0405' }
    ]
  };
  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceSnapshot(figures), {
    subtotal: 840, discount: 0, tax: 56, cgst: 28, sgst: 28, total: 896,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 640, tax: 32 },
      { hsn: '0405', gstPercent: 12, gross: 200, tax: 24 }
    ]
  });
  assert.deepEqual(billed.lines.map(function (line) { return line.gstPercent; }), [5, 12]);
  assert.equal(billed.tax, 56);
  assert.equal(billed.total, 896);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 640, qty: 1, hsn: '1006' }]
  };
  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceSnapshot(figures), {
    subtotal: 640, discount: 64, tax: 28.8, cgst: 14.4, sgst: 14.4, total: 604.8,
    lines: [{ hsn: '1006', gstPercent: 5, gross: 640, tax: 28.8 }]
  });
  assert.equal(billed.discount, 64);
  assert.equal(billed.tax, 28.8);
  assert.equal(billed.total, 604.8);
});

test('CURRENT BEHAVIOUR: #1004 applies the SAVE10 cap on a 2240 rupee invoice', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Dal', price: 800, qty: 2, hsn: '0713' }
    ]
  };
  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceSnapshot(figures), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 640, tax: 29.86 },
      { hsn: '0713', gstPercent: 5, gross: 1600, tax: 74.64 }
    ]
  });
  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 104.5);
  assert.equal(billed.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 160, qty: 2, hsn: '0902' },
      { name: 'Coffee', price: 180, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  };
  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceSnapshot(figures), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    lines: [
      { hsn: '0902', gstPercent: 18, gross: 320, tax: 57.6 },
      { hsn: '0901', gstPercent: 18, gross: 180, tax: 32.4 }
    ]
  });
  assert.equal(billed.tax, figures.tax);
  assert.equal(billed.total, figures.total);
});

test('invoice matches checkout for mixed HSN slabs and capped SAVE10', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 960, qty: 1, hsn: '0405' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(billed.discount, 150);
  assert.deepEqual(invoiceSnapshot(figures), {
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total,
    lines: billed.lines.map(function (line) {
      return { hsn: line.hsn, gstPercent: line.gstPercent, gross: line.gross, tax: line.tax };
    })
  });
});
