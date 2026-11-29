var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('REGRESSION: invoice matches checkout HSN slabs, capped coupons and line GST', function () {
  var scenarios = [
    { id: 1001, coupon: '', items: mixedSlabs() },
    { id: 1002, coupon: 'SAVE10', items: [
      item(1, 'Rice', '1006', 640, 1, 5),
      item(4, 'Sunflower oil', '1512', 190, 2, 5)
    ] },
    { id: 1004, coupon: 'SAVE10', items: [
      item(5, 'Groundnut oil', '1508', 1120, 2, 5)
    ] },
    { id: 1008, coupon: '', items: [
      item(8, 'Tea', '0902', 140, 1, 18),
      item(12, 'Sherbet', '2106', 180, 2, 18)
    ] }
  ];
  scenarios.forEach(function (order) {
    // Checkout saves HSN on lines, without an explicit gstRate.
    order.items.forEach(function (it) { delete it.gstRate; });
    var billed = pricing.computeTotals(order.items, order.coupon);
    var printed = invoice.computeInvoiceFigures(order);
    assert.deepStrictEqual(figures(printed), figures(billed), 'order #' + order.id);
    printed.rows.forEach(function (row, index) {
      assert.strictEqual(row.gstPercent, billed.lines[index].gstPercent);
      assert.strictEqual(row.lineTax, billed.lines[index].tax);
      assert.strictEqual(row.line, billed.lines[index].gross);
    });
  });
});

// Synthetic orders only: never import store.js or load data/db.json.
// gstRate is expressed as a percentage (5, 12, 18), not a decimal.
function item(id, name, hsn, price, qty, gstRate) {
  return { id: id, name: name, sku: 'TEST-' + id, hsn: hsn,
    price: price, qty: qty, gstRate: gstRate };
}

function mixedSlabs() {
  // Model #1001's no-coupon scenario with the requested 5% / 12% mix.
  return [
    item(1, 'Rice', '1006', 640, 1, 5),
    item(6, 'Ghee', '0405', 450, 1, 12)
  ];
}

function figures(result) {
  return {
    subtotal: result.subtotal, discount: result.discount, tax: result.tax,
    cgst: result.cgst, sgst: result.sgst, total: result.total
  };
}

function compare(order, expectedInvoice, expectedPricing, expectedRows) {
  // Both calculators receive the exact same items and coupon.
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.deepStrictEqual(figures(printed), expectedInvoice);
  assert.deepStrictEqual(figures(billed), expectedPricing);
  assert.deepStrictEqual(printed.rows, expectedRows.map(function (row, index) {
    var it = order.items[index];
    return {
      name: it.name, sku: it.sku, hsn: it.hsn, qty: it.qty, price: it.price,
      gstPercent: row[0], line: row[1], lineTax: row[2]
    };
  }));
  return { printed: printed, billed: billed };
}

test('CURRENT BEHAVIOUR: #1001 explicit 5% and 12%, no coupon, matches billing', function () {
  var expected = { subtotal: 1090, discount: 0, tax: 86,
    cgst: 43, sgst: 43, total: 1176 };
  compare({ id: 1001, items: mixedSlabs(), coupon: '' }, expected, expected,
    [[5, 640, 32], [12, 450, 54]]);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 discounts before GST and matches billing', function () {
  var result = compare({ id: 1002, coupon: 'SAVE10', items: [
    item(1, 'Rice', '1006', 640, 1, 5),
    item(4, 'Sunflower oil', '1512', 190, 2, 5)
  ] },
  { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
  { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
  [[5, 640, 28.8], [5, 380, 17.1]]);
  assert.strictEqual(result.printed.total, result.billed.total);
  assert.strictEqual(result.printed.tax, result.billed.tax);
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 respects the 150 cap on 2240', function () {
  var result = compare({ id: 1004, coupon: 'SAVE10', items: [
    item(5, 'Groundnut oil', '1508', 1120, 2, 5)
  ] },
  { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
  { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
  [[5, 2240, 104.5]]);
  assert.strictEqual(result.printed.total, result.billed.total);
});

test('CURRENT BEHAVIOUR: #1008 all 18%, no coupon, matches billing', function () {
  var expected = { subtotal: 500, discount: 0, tax: 90,
    cgst: 45, sgst: 45, total: 590 };
  compare({ id: 1008, coupon: '', items: [
    item(8, 'Tea', '0902', 140, 1, 18),
    item(12, 'Sherbet', '2106', 180, 2, 18)
  ] }, expected, expected, [[18, 140, 25.2], [18, 360, 64.8]]);
});

test('CURRENT BEHAVIOUR: #1001 HSN-only lines use the matching 5% and 12% slabs', function () {
  var items = mixedSlabs();
  items.forEach(function (it) { delete it.gstRate; });
  // Missing gstRate is intentional: characterize the HSN-only line shape.
  compare({ id: 1001, items: items, coupon: '' },
    { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    [[5, 640, 32], [12, 450, 54]]);
});
