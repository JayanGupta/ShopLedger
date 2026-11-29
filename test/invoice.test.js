var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function figures(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

test('invoice matches checkout for mixed HSN slabs with a capped SAVE10 coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 100, qty: 10, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 310, qty: 4, hsn: '0405' }
    ]
  };

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures(billed), {
    subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49
  });
  assert.deepEqual(figures(printed), figures(billed));
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 46.65], [12, 138.84]]);
});

test('CURRENT BEHAVIOUR: #1001 invoice uses 5% and 12% HSN slabs', function () {
  // Checkout snapshots carry hsn but omit the optional gstRate override.
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { id: 1, name: 'Rice', price: 50, qty: 2, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 200, qty: 1, hsn: '0405' }
    ]
  };

  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures(printed), {
    subtotal: 300, discount: 0, tax: 29, cgst: 14.5, sgst: 14.5, total: 329
  });
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 5], [12, 24]]);
  assert.deepEqual(billed.lines.map(line => [line.gstPercent, line.tax]), [[5, 5], [12, 24]]);
  assert.deepEqual(figures(billed), {
    subtotal: 300, discount: 0, tax: 29, cgst: 14.5, sgst: 14.5, total: 329
  });
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ id: 3, name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: 18 }]
  };

  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures(printed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[18, 97.2]]);
  assert.deepEqual(figures(billed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
});

test('CURRENT BEHAVIOUR: #1004 invoice caps SAVE10 at 150', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ id: 1, name: 'Rice', price: 112, qty: 20, hsn: '1006', gstRate: 5 }]
  };

  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures(printed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 104.5]]);
  assert.deepEqual(figures(billed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% lines without a coupon', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { id: 3, name: 'Tea', price: 150, qty: 2, hsn: '0902' },
      { id: 4, name: 'Coffee', price: 200, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  };

  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);
  var expected = {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  };

  assert.deepEqual(figures(printed), expected);
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[18, 54], [18, 36]]);
  assert.deepEqual(figures(billed), expected);
});
