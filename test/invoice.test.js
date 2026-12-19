var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Real checkout lines normally carry an HSN and no explicit GST rate.
// These fixtures model the relevant billing scenarios entirely in memory.
var mixedSlabOrder = {
  id: 1001,
  coupon: '',
  items: [
    { id: 1, sku: 'RICE', name: 'Rice', price: 200, qty: 2, hsn: '1006', gstRate: undefined },
    { id: 2, sku: 'GHEE', name: 'Ghee', price: 210, qty: 1, hsn: '0405', gstRate: undefined }
  ]
};

var save10Order = {
  id: 1002,
  coupon: 'SAVE10',
  items: [
    { id: 1, sku: 'RICE', name: 'Rice', price: 120, qty: 5, hsn: '1006', gstRate: undefined },
    { id: 3, sku: 'OIL', name: 'Sunflower oil', price: 210, qty: 2, hsn: '1512', gstRate: undefined }
  ]
};

var cappedOrder = {
  id: 1004,
  coupon: 'SAVE10',
  items: [
    { id: 4, sku: 'GROUNDNUT', name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
  ]
};

var eighteenPercentOrder = {
  id: 1008,
  coupon: '',
  items: [
    { id: 5, sku: 'TEA', name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: 18 },
    { id: 6, sku: 'SYRUP', name: 'Syrup', price: 200, qty: 1, hsn: '2106', gstRate: undefined }
  ]
};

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

function invoiceLines(figures) {
  return figures.rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.line, row.lineTax];
  });
}

function checkoutLines(figures) {
  return figures.lines.map(function (line) {
    return [line.hsn, line.gstPercent, line.gross, line.tax];
  });
}

test('CURRENT BEHAVIOUR: #1001 invoice uses each item HSN slab', function () {
  var billed = pricing.computeTotals(mixedSlabOrder.items, mixedSlabOrder.coupon);
  var printed = invoice.computeInvoiceFigures(mixedSlabOrder);

  assert.deepEqual(totals(billed), {
    subtotal: 610, discount: 0, tax: 45.2, cgst: 22.6, sgst: 22.6, total: 655.2
  });
  assert.deepEqual(checkoutLines(billed), [
    ['1006', 5, 400, 20], ['0405', 12, 210, 25.2]
  ]);
  assert.deepEqual(totals(printed), {
    subtotal: 610, discount: 0, tax: 45.2, cgst: 22.6, sgst: 22.6, total: 655.2
  });
  assert.deepEqual(invoiceLines(printed), [
    ['1006', 5, 400, 20], ['0405', 12, 210, 25.2]
  ]);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', function () {
  var billed = pricing.computeTotals(save10Order.items, save10Order.coupon);
  var printed = invoice.computeInvoiceFigures(save10Order);

  assert.deepEqual(totals(billed), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  });
  assert.deepEqual(checkoutLines(billed), [
    ['1006', 5, 600, 27], ['1512', 5, 420, 18.9]
  ]);
  assert.deepEqual(totals(printed), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  });
  assert.deepEqual(invoiceLines(printed), [
    ['1006', 5, 600, 27], ['1512', 5, 420, 18.9]
  ]);
});

test('CURRENT BEHAVIOUR: #1004 invoice honours the SAVE10 discount cap', function () {
  var billed = pricing.computeTotals(cappedOrder.items, cappedOrder.coupon);
  var printed = invoice.computeInvoiceFigures(cappedOrder);

  assert.deepEqual(totals(billed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.deepEqual(checkoutLines(billed), [['1508', 5, 2240, 104.5]]);
  assert.deepEqual(totals(printed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.deepEqual(invoiceLines(printed), [['1508', 5, 2240, 104.5]]);
});

test('CURRENT BEHAVIOUR: #1008 invoice agrees with checkout at 18% without a coupon', function () {
  var billed = pricing.computeTotals(eighteenPercentOrder.items, eighteenPercentOrder.coupon);
  var printed = invoice.computeInvoiceFigures(eighteenPercentOrder);

  assert.deepEqual(totals(billed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(checkoutLines(billed), [
    ['0902', 18, 300, 54], ['2106', 18, 200, 36]
  ]);
  assert.deepEqual(totals(printed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(invoiceLines(printed), [
    ['0902', 18, 300, 54], ['2106', 18, 200, 36]
  ]);
});

test('Invoice figures and printable total match checkout across all four orders', function () {
  var orders = [cappedOrder, mixedSlabOrder, save10Order, eighteenPercentOrder];

  orders.forEach(function (order) {
    var billed = pricing.computeTotals(order.items, order.coupon);
    var printed = invoice.computeInvoiceFigures(order);

    assert.deepEqual(totals(printed), totals(billed), 'Order #' + order.id + ' totals');
    assert.deepEqual(invoiceLines(printed), checkoutLines(billed), 'Order #' + order.id + ' GST rows');

    var html = invoice.render(Object.assign({}, order, { total: billed.total }));
    assert.ok(html.includes('Invoice Total</td><td class="r">₹' + billed.total.toFixed(2)));
    assert.ok(!html.includes('Accountant Reconciliation Notice'));
  });
});
