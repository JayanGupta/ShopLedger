var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Synthetic fixtures model the named scenarios without loading the order store.
test('CURRENT BEHAVIOUR: #1001 invoice uses 5% and 12% HSN slabs', function () {
  var order = {
    coupon: '',
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
    ]
  };
  var { rows, ...figures } = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assert.deepEqual(rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.line, row.lineTax];
  }), [['1006', 5, 200, 10], ['0405', 12, 300, 36]]);
  assert.deepEqual(checkout.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }), [[5, 10], [12, 36]]);
  assert.equal(checkout.tax, 46);
  assert.equal(checkout.total, 546);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: 18 }]
  };
  var { rows, ...figures } = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures, {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assert.equal(rows[0].lineTax, 97.2);
  assert.equal(checkout.discount, 60);
  assert.equal(checkout.tax, 97.2);
  assert.equal(checkout.total, figures.total);
});

test('CURRENT BEHAVIOUR: #1004 invoice honors the SAVE10 cap on 2240', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 560, qty: 4, hsn: '0902', gstRate: 18 }]
  };
  var { rows, ...figures } = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures, {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2
  });
  assert.equal(rows[0].lineTax, 376.2);
  assert.equal(checkout.discount, 150);
  assert.equal(checkout.tax, 376.2);
  assert.equal(checkout.total, 2466.2);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout at 18% without a coupon', function () {
  var order = {
    coupon: '',
    items: [
      { name: 'Tea', price: 100, qty: 1, hsn: '0902' },
      { name: 'Coffee', price: 100, qty: 2, hsn: '0901', gstRate: 18 }
    ]
  };
  var { rows, ...figures } = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var { taxable, lines, ...checkoutFigures } = checkout;

  assert.deepEqual(figures, {
    subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354
  });
  assert.deepEqual(rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), [[18, 18], [18, 36]]);
  assert.deepEqual(figures, checkoutFigures);
});


test('invoice matches checkout for mixed GST with a capped coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut oil', price: 560, qty: 2, hsn: '1508' },
      { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
    ]
  };
  var { rows, ...invoiceFigures } = invoice.computeInvoiceFigures(order);
  var { taxable, lines, ...checkoutFigures } = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(checkoutFigures, {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  assert.deepEqual(invoiceFigures, checkoutFigures);
  assert.deepEqual(rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.lineTax];
  }), [['1508', 5, 52.25], ['0405', 12, 125.4]]);
});
