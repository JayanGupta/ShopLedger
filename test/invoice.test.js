var test = require('node:test');
var assert = require('node:assert').strict;

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice matches checkout GST by HSN and applies the capped coupon before tax', function () {
  var items = [
    { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 500, qty: 2 },
    { id: 2, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 620, qty: 2 }
  ];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var order = {
    id: 1001,
    items: items,
    coupon: 'SAVE10',
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  };

  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 185.49,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: 2275.49
  });
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.lineTax];
  }), [
    ['1006', 5, 46.65],
    ['0405', 12, 138.84]
  ]);

  var html = invoice.render(order);
  assert.match(html, /Gross Subtotal<\/td><td[^>]*>₹2240\.00/);
  assert.match(html, /Total GST\)<\/td><td[^>]*>₹185\.49/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00/);
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹2275\.49/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

  // Simulate a reprint after GST rates changed since checkout.
  order.tax = 200;
  order.total = 2290;
  var reprint = invoice.render(order);
  assert.match(reprint, /Total GST\)<\/td><td[^>]*>₹200\.00/);
  assert.match(reprint, /Invoice Total<\/td><td[^>]*>₹2290\.00/);
  assert.match(reprint, /The original line GST breakdown is unavailable/);
  assert.doesNotMatch(reprint, /<td class="r">(?:5|12)%<\/td>/);
});
