var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function calculate(order) {
  // Saved order lines carry HSN without a gstRate override.
  return {
    printed: invoice.computeInvoiceFigures(order),
    billed: pricing.computeTotals(order.items, order.coupon)
  };
}

function totals(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

function invoiceGst(figures) {
  return figures.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  });
}

test('CURRENT BEHAVIOUR: #1001 prints the 5% and 12% GST slabs billed at checkout', function () {
  var result = calculate({
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 100, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 100, qty: 2, hsn: '0405' }
    ]
  });

  assert.deepEqual(invoiceGst(result.printed), [[5, 5], [12, 24]]);
  assert.deepEqual(totals(result.printed), {
    subtotal: 300, discount: 0, tax: 29, cgst: 14.50, sgst: 14.50, total: 329
  });
  assert.deepEqual(result.billed.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }), [[5, 5], [12, 24]]);
  assert.equal(result.billed.total, 329);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', function () {
  var result = calculate({
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
    ]
  });

  assert.deepEqual(invoiceGst(result.printed), [[5, 28.80], [5, 17.10]]);
  assert.deepEqual(totals(result.printed), {
    subtotal: 1020, discount: 102, tax: 45.90,
    cgst: 22.95, sgst: 22.95, total: 963.90
  });
  assert.deepEqual(totals(result.billed), {
    subtotal: 1020, discount: 102, tax: 45.90,
    cgst: 22.95, sgst: 22.95, total: 963.90
  });
});

test('CURRENT BEHAVIOUR: #1004 honours the ₹150 SAVE10 cap', function () {
  var result = calculate({
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', price: 2240, qty: 1, hsn: '1508' }]
  });

  assert.deepEqual(invoiceGst(result.printed), [[5, 104.50]]);
  assert.deepEqual(totals(result.printed), {
    subtotal: 2240, discount: 150, tax: 104.50,
    cgst: 52.25, sgst: 52.25, total: 2194.50
  });
  assert.deepEqual(totals(result.billed), {
    subtotal: 2240, discount: 150, tax: 104.50,
    cgst: 52.25, sgst: 52.25, total: 2194.50
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', function () {
  var result = calculate({
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 100, qty: 2, hsn: '0902' },
      { name: 'Syrup', price: 300, qty: 1, hsn: '2106' }
    ]
  });

  assert.deepEqual(invoiceGst(result.printed), [[18, 36], [18, 54]]);
  assert.deepEqual(totals(result.printed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(totals(result.printed), totals(result.billed));
});

test('invoice matches checkout for mixed GST slabs and a capped coupon', function () {
  var order = {
    coupon: 'SAVE10',
    total: 2257.20,
    items: [
      { name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 480, qty: 2, hsn: '0405' }
    ]
  };
  var result = calculate(order);

  assert.deepEqual(totals(result.printed), totals(result.billed));
  assert.deepEqual(totals(result.printed), {
    subtotal: 2240, discount: 150, tax: 167.20,
    cgst: 83.60, sgst: 83.60, total: 2257.20
  });
  assert.deepEqual(invoiceGst(result.printed), [[5, 59.71], [12, 107.49]]);

  var html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2257\.20<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
