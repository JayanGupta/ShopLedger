var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 12% HSN slabs', function () {
  // Checkout order lines carry HSN without a gstRate override.
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { id: 1, name: 'Rice', price: 100, qty: 4, hsn: '1006' },
      { id: 2, name: 'Butter', price: 150, qty: 2, hsn: '0405' }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(figures, {
    subtotal: 700,
    discount: 0,
    tax: 56,
    cgst: 28,
    sgst: 28,
    total: 756,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 4, price: 100, gstPercent: 5, line: 400, lineTax: 20 },
      { name: 'Butter', sku: '-', hsn: '0405', qty: 2, price: 150, gstPercent: 12, line: 300, lineTax: 36 }
    ]
  });
  assert.deepStrictEqual(checkout.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }), [[5, 20], [12, 36]]);
  assert.strictEqual(checkout.tax, 56);
  assert.strictEqual(checkout.total, 756);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 100, qty: 10, hsn: '1006' }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(figures, {
    subtotal: 1000,
    discount: 100,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 10, price: 100, gstPercent: 5, line: 1000, lineTax: 45 }
    ]
  });
  assert.strictEqual(checkout.discount, 100);
  assert.strictEqual(checkout.tax, 45);
  assert.strictEqual(checkout.total, 945);
});

test('CURRENT BEHAVIOUR: #1004 invoice honors the SAVE10 cap on a 2240 subtotal', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 3, name: 'Tea', price: 280, qty: 8, hsn: '0902', gstRate: 18 }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(figures, {
    subtotal: 2240,
    discount: 150,
    tax: 376.2,
    cgst: 188.1,
    sgst: 188.1,
    total: 2466.2,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 8, price: 280, gstPercent: 18, line: 2240, lineTax: 376.2 }
    ]
  });
  assert.strictEqual(checkout.discount, 150);
  assert.strictEqual(checkout.tax, 376.2);
  assert.strictEqual(checkout.total, 2466.2);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% items without a coupon', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { id: 3, name: 'Tea', price: 175, qty: 2, hsn: '0902', gstRate: 18 },
      { id: 4, name: 'Coffee', price: 100, qty: 3, hsn: '0901' }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(figures, {
    subtotal: 650,
    discount: 0,
    tax: 117,
    cgst: 58.5,
    sgst: 58.5,
    total: 767,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 2, price: 175, gstPercent: 18, line: 350, lineTax: 63 },
      { name: 'Coffee', sku: '-', hsn: '0901', qty: 3, price: 100, gstPercent: 18, line: 300, lineTax: 54 }
    ]
  });
  assert.strictEqual(checkout.subtotal, figures.subtotal);
  assert.strictEqual(checkout.discount, figures.discount);
  assert.strictEqual(checkout.tax, figures.tax);
  assert.strictEqual(checkout.cgst, figures.cgst);
  assert.strictEqual(checkout.sgst, figures.sgst);
  assert.strictEqual(checkout.total, figures.total);
});

test('invoice matches checkout for mixed GST slabs with a capped coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 560, qty: 2, hsn: '1006' },
      { id: 2, name: 'Butter', price: 1120, qty: 1, hsn: '0405' }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lineGst: figures.rows.map(function (row) {
      return [row.gstPercent, row.lineTax];
    })
  }, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    lineGst: [[5, 52.25], [12, 125.4]]
  });
});
