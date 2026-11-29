var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Entirely synthetic fixtures: no store import, filesystem access, or database.
// Undefined gstRate models saved lines without a resolved rate. The #1001-style
// fixture deliberately uses the requested 5% / 12% mix, not historical contents.
function item(id, name, hsn, price, qty, gstRate) {
  return { id: id, name: name, sku: 'TEST-' + id, hsn: hsn,
    price: price, qty: qty, gstRate: gstRate };
}

var cases = [
  {
    name: '#1001-style invoice uses HSN slabs without explicit gstRate',
    order: {
      id: 1001,
      coupon: '',
      items: [item(1, 'Rice', '1006', 640, 1), item(6, 'Ghee', '0405', 450, 1)]
    },
    billed: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    slabs: [5, 12],
    figures: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { name: 'Rice', sku: 'TEST-1', hsn: '1006', qty: 1, price: 640,
          gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'TEST-6', hsn: '0405', qty: 1, price: 450,
          gstPercent: 12, line: 450, lineTax: 54 }
      ]
    }
  },
  {
    name: '#1002 invoice applies SAVE10 before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [item(1, 'Rice', '1006', 640, 1), item(4, 'Oil', '1512', 190, 2)]
    },
    billed: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    slabs: [5, 5],
    figures: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rows: [
        { name: 'Rice', sku: 'TEST-1', hsn: '1006', qty: 1, price: 640,
          gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Oil', sku: 'TEST-4', hsn: '1512', qty: 2, price: 190,
          gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    }
  },
  {
    name: '#1004 invoice respects SAVE10 cap on 2240',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item(5, 'Bulk oil', '1508', 1120, 2)]
    },
    billed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    slabs: [5],
    figures: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { name: 'Bulk oil', sku: 'TEST-5', hsn: '1508', qty: 2, price: 1120,
          gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% invoice matches checkout without coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [item(8, 'Tea', '0902', 140, 1), item(12, 'Concentrate', '2106', 180, 2)]
    },
    billed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    slabs: [18, 18],
    figures: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Tea', sku: 'TEST-8', hsn: '0902', qty: 1, price: 140,
          gstPercent: 18, line: 140, lineTax: 25.2 },
        { name: 'Concentrate', sku: 'TEST-12', hsn: '2106', qty: 2, price: 180,
          gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: explicit 5% and 12% gstRate values match without coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [item(1, 'Rice', '1006', 640, 1, 5), item(6, 'Ghee', '0405', 450, 1, 12)]
    },
    billed: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    slabs: [5, 12],
    figures: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { name: 'Rice', sku: 'TEST-1', hsn: '1006', qty: 1, price: 640,
          gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'TEST-6', hsn: '0405', qty: 1, price: 450,
          gstPercent: 12, line: 450, lineTax: 54 }
      ]
    }
  }
];

cases.forEach(function (fixture) {
  test(fixture.name, function () {
    // Both calculations receive exactly the same item array and coupon.
    var billed = pricing.computeTotals(fixture.order.items, fixture.order.coupon);
    var figures = invoice.computeInvoiceFigures(fixture.order);

    assert.deepStrictEqual(figures, fixture.figures, 'Pin the complete current invoice result');
    Object.keys(fixture.billed).forEach(function (key) {
      assert.strictEqual(billed[key], fixture.billed[key], 'Checkout ' + key);
    });
    assert.deepStrictEqual(billed.lines.map(function (line) {
      return line.gstPercent;
    }), fixture.slabs, 'Pin checkout GST slabs independently of invoice rows');
  });
});

test('invoice matches checkout slabs, capped discount before GST, and printed totals', function () {
  var order = {
    id: 2001,
    coupon: 'SAVE10',
    items: [
      item(1, 'Rice', '1006', 640, 2),
      item(6, 'Ghee', '0405', 450, 2),
      item(8, 'Tea', '0902', 140, 1)
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  var expected = {
    subtotal: 2320, discount: 150, tax: 184.45,
    cgst: 92.23, sgst: 92.22, total: 2354.45
  };

  Object.keys(expected).forEach(function (key) {
    assert.strictEqual(billed[key], expected[key], 'Checkout ' + key);
    assert.strictEqual(figures[key], expected[key], 'Invoice ' + key);
  });
  assert.deepStrictEqual(figures.rows.map(function (row) {
    return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
  }), [
    { gstPercent: 5, line: 1280, lineTax: 59.86 },
    { gstPercent: 12, line: 900, lineTax: 101.02 },
    { gstPercent: 18, line: 140, lineTax: 23.57 }
  ]);
  figures.rows.forEach(function (row, index) {
    assert.strictEqual(row.lineTax, billed.lines[index].tax);
    assert.strictEqual(row.gstPercent, billed.lines[index].gstPercent);
  });

  order.total = billed.total;
  var html = invoice.render(order);
  assert.match(html, /Gross Subtotal<\/td><td class="r">₹2320\.00/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹184\.45/);
  assert.match(html, /Coupon Discount \(SAVE10\).*?-₹150\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2354\.45/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice:/);
});
