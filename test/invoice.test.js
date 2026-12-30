var test = require('node:test');
var assert = require('node:assert');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  return { id: id, sku: 'SKU-' + id, name: name, hsn: hsn, price: price, qty: qty };
}

function order(items, coupon, discount) {
  return { id: 1, items: items, coupon: coupon || '', discount: discount || 0 };
}

function figures(value) {
  var result = invoice.computeInvoiceFigures(value);
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    total: result.total
  };
}

test('invoice applies HSN slabs to mixed-rate orders', function () {
  var value = order([
    item(8, 'Packaged tea', '0902', 140, 2),
    item(2, 'Toor dal', '0713', 165, 2)
  ]);
  assert.deepStrictEqual(figures(value), { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('invoice uses checkout discount and tax on discounted line values', function () {
  var value = order([
    item(1, 'Rice', '1006', 640, 1),
    item(4, 'Sunflower oil', '1512', 190, 2)
  ], 'SAVE10', 102);
  assert.deepStrictEqual(figures(value), { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('invoice respects coupon caps and the HSN rate', function () {
  var value = order([item(5, 'Groundnut oil', '1508', 1120, 2)], 'SAVE10', 150);
  assert.deepStrictEqual(figures(value), { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('invoice applies flat discounts before GST', function () {
  var value = order([
    item(7, 'Butter', '0405', 260, 1),
    item(8, 'Tea', '0902', 140, 1)
  ], 'FLAT50', 50);
  assert.deepStrictEqual(figures(value), { subtotal: 400, discount: 50, tax: 49.35, total: 399.35 });
});

test('invoice agrees with checkout for stored orders', function () {
  var values = [
    order([item(6, 'Ghee', '0405', 450, 2), item(4, 'Sunflower oil', '1512', 190, 2)], '', 0),
    order([item(8, 'Tea', '0902', 140, 1), item(12, 'Kokum', '2106', 180, 2)], '', 0)
  ];
  values[0].id = 1007;
  values[1].id = 1008;
  values.forEach(function (value) {
    var billed = pricing.computeTotals(value.items, value.coupon);
    value.discount = billed.discount;
    assert.deepStrictEqual(figures(value), {
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      total: billed.total
    });
  });
});

test('invoice preserves the discount recorded on an old order', function () {
  var value = order([item(1, 'Rice', '1006', 640, 2)], 'DIWALI20', 250);
  assert.strictEqual(invoice.computeInvoiceFigures(value).discount, 250);
});
