var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function line(id, hsn, price, qty) {
  return { id: id, sku: 'SKU-' + id, name: 'Item ' + id, hsn: hsn, price: price, qty: qty };
}

function figures(items, coupon) {
  return invoice.computeInvoiceFigures({ items: items, coupon: coupon || '' });
}

test('CURRENT BEHAVIOUR: mixed HSN items without a coupon', function () {
  var result = figures([line(1, '1006', 100, 1), line(2, '0405', 100, 1)]);
  assert.equal(result.subtotal, 200);
  assert.deepEqual(result.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
  assert.equal(result.tax, 17);
  assert.equal(result.total, 217);
});

test('CURRENT BEHAVIOUR: SAVE10 below its maximum discount', function () {
  var result = figures([line(1, '1006', 510, 2)], 'SAVE10');
  assert.equal(result.subtotal, 1020);
  assert.equal(result.discount, 102);
  assert.equal(result.tax, 45.9);
  assert.equal(result.total, 963.9);
});

test('CURRENT BEHAVIOUR: SAVE10 above its maximum discount', function () {
  var result = figures([line(1, '1508', 1120, 2)], 'SAVE10');
  assert.equal(result.subtotal, 2240);
  assert.equal(result.discount, 150);
  assert.equal(result.tax, 104.5);
  assert.equal(result.total, 2194.5);
});

test('CURRENT BEHAVIOUR: all 18 percent items without a coupon', function () {
  var result = figures([line(1, '0902', 500, 2)]);
  assert.equal(result.subtotal, 1000);
  assert.equal(result.discount, 0);
  assert.equal(result.tax, 180);
  assert.equal(result.total, 1180);
});

test('invoice matches checkout HSN slabs, capped discounts before tax, and rendered totals', function () {
  var scenarios = [
    {
      items: [line(1, '1006', 1000, 1), line(2, '0405', 1000, 1), line(3, '0902', 1000, 1)],
      coupon: 'SAVE10',
      expected: { subtotal: 3000, discount: 150, tax: 332.5, total: 3182.5 },
      rates: [5, 12, 18], taxes: [47.5, 114, 171]
    },
    {
      items: [line(1, '1006', 510, 2)], coupon: 'SAVE10',
      expected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
      rates: [5], taxes: [45.9]
    },
    {
      items: [line(1, '1508', 1120, 2)], coupon: 'SAVE10',
      expected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
      rates: [5], taxes: [104.5]
    },
    {
      items: [line(1, '1006', 100, 1), line(2, '0405', 100, 1)], coupon: '',
      expected: { subtotal: 200, discount: 0, tax: 17, total: 217 },
      rates: [5, 12], taxes: [5, 12]
    },
    {
      items: [line(1, '1006', 500, 1)], coupon: 'FLAT50',
      expected: { subtotal: 500, discount: 50, tax: 22.5, total: 472.5 },
      rates: [5], taxes: [22.5]
    }
  ];

  scenarios.forEach(function (scenario, index) {
    var totals = pricing.computeTotals(scenario.items, scenario.coupon);
    var order = Object.assign({ id: index + 1, items: scenario.items, coupon: scenario.coupon }, totals);
    var result = invoice.computeInvoiceFigures(order);
    Object.keys(scenario.expected).forEach(function (key) {
      assert.equal(totals[key], scenario.expected[key], 'checkout ' + key);
      assert.equal(result[key], scenario.expected[key], 'invoice ' + key);
    });
    assert.equal(result.cgst, totals.cgst);
    assert.equal(result.sgst, totals.sgst);
    assert.deepEqual(result.rows.map(function (row) { return row.gstPercent; }), scenario.rates);
    assert.deepEqual(result.rows.map(function (row) { return row.lineTax; }), scenario.taxes);
    result.rows.forEach(function (row, itemIndex) {
      var item = scenario.items[itemIndex];
      assert.equal(row.name, item.name);
      assert.equal(row.sku, item.sku);
      assert.equal(row.hsn, item.hsn);
      assert.equal(row.price, item.price);
      assert.equal(row.qty, item.qty);
      assert.equal(row.line, totals.lines[itemIndex].gross);
    });
    var html = invoice.render(order);
    assert.ok(html.includes('Invoice Total</td><td class="r">₹' + totals.total.toFixed(2)));
    assert.ok(!html.includes('Accountant Reconciliation Notice:'));
    var wrongTotal = Object.assign({}, order, { total: totals.total + 10 });
    assert.ok(invoice.render(wrongTotal).includes('Accountant Reconciliation Notice:'));
  });
});
