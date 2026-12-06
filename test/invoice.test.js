var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', price: 140, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Unpolished Toor Dal 1kg', price: 165, qty: 2, hsn: '0713', gstRate: 5 }
    ],
    expected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 },
    checkout: { discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Cold-Pressed Sunflower Oil 1L', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
    ],
    expected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    checkout: { discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
    ],
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    checkout: { discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
      { name: 'Kokum Sherbet Concentrate 750ml', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
    ],
    expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    checkout: { discount: 0, tax: 90, total: 590 }
  }
];

orders.forEach(function (order) {
  test('CURRENT BEHAVIOUR: invoice #' + order.id + ' figures', function () {
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total
    }, order.expected);
    assert.deepEqual({
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, order.checkout);
  });
});

orders.forEach(function (order) {
  test('invoice #' + order.id + ' matches checkout tax and totals', function () {
    var items = order.items.map(function (item) {
      return {
        name: item.name,
        price: item.price,
        qty: item.qty,
        hsn: item.hsn
      };
    });
    var invoiceFigures = invoice.computeInvoiceFigures({ items: items, coupon: order.coupon });
    var checkoutFigures = pricing.computeTotals(items, order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      total: invoiceFigures.total
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    });
    assert.deepEqual(invoiceFigures.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    }), checkoutFigures.lines.map(function (line) {
      return { gstPercent: line.gstPercent, lineTax: line.tax };
    }));
  });
});
