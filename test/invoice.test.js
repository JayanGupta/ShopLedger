var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');

test('SAVE10 caps the discount before 5% GST', function () {
  var order = { items: [{ name: 'Oil', hsn: '1508', price: 1120, qty: 2 }],
    coupon: 'SAVE10', total: 2194.50 };
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.50);
  assert.equal(figures.total, order.total);
  assert.equal(figures.rows[0].lineTax, 104.50);
  assert.doesNotMatch(invoice.render(order), /Reconciliation Notice/);
});

test('mixed HSN slabs use the discounted taxable value per line', function () {
  var figures = invoice.computeInvoiceFigures({ coupon: 'SAVE10', items: [
    { hsn: '1006', price: 400, qty: 1 },
    { hsn: '0405', price: 200, qty: 1 },
    { hsn: '0902', price: 100, qty: 1 }
  ] });
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [18, 21.6, 16.2]);
  assert.equal(figures.total, 685.8);
  assert.equal(figures.cgst, 27.9);
  assert.equal(figures.sgst, 27.9);
});
