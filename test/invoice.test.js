var test = require('node:test');
var assert = require('node:assert');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// In-memory models only: do not import the store or load persisted orders.
// Normal saved items have HSN but no resolved gstRate. Keep it explicitly
// undefined here to exercise that fallback, rather than supplying a new rate.
var cases = [
  {
    name: '#1001 model uses 5% and 12% HSN slabs without gstRate',
    id: 1001,
    coupon: '',
    // Adapted to the requested 5% / 12% mix, not an exact historical copy.
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
      { id: 7, name: 'Butter', sku: 'DRY-002', price: 260, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    checkout: [900, 0, 63.2, 31.6, 31.6, 963.2],
    checkoutLines: [[5, 0, 32], [12, 0, 31.2]],
    figures: [900, 0, 63.2, 31.6, 31.6, 963.2],
    invoiceLines: [[5, 640, 32], [12, 260, 31.2]]
  },
  {
    name: '#1002 SAVE10 discounts the subtotal before HSN GST',
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
      { id: 4, name: 'Sunflower oil', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
    ],
    checkout: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    checkoutLines: [[5, 64, 28.8], [5, 38, 17.1]],
    figures: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    invoiceLines: [[5, 640, 28.8], [5, 380, 17.1]]
  },
  {
    name: '#1004 invoice respects the SAVE10 Rs150 cap before HSN GST',
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut oil', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
    ],
    checkout: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    checkoutLines: [[5, 150, 104.5]],
    figures: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    invoiceLines: [[5, 2240, 104.5]]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% items without a coupon match checkout',
    id: 1008,
    coupon: '',
    items: [
      { id: 8, name: 'Tea', sku: 'BEV-001', price: 140, qty: 1, hsn: '0902', gstRate: undefined },
      { id: 12, name: 'Kokum syrup', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: undefined }
    ],
    checkout: [500, 0, 90, 45, 45, 590],
    checkoutLines: [[18, 0, 25.2], [18, 0, 64.8]],
    figures: [500, 0, 90, 45, 45, 590],
    invoiceLines: [[18, 140, 25.2], [18, 360, 64.8]]
  },
  {
    name: 'CURRENT BEHAVIOUR: explicit percentage gstRate values preserve the 5% and 12% mix',
    id: 1001,
    coupon: '',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { id: 7, name: 'Butter', sku: 'DRY-002', price: 260, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    checkout: [900, 0, 63.2, 31.6, 31.6, 963.2],
    checkoutLines: [[5, 0, 32], [12, 0, 31.2]],
    figures: [900, 0, 63.2, 31.6, 31.6, 963.2],
    invoiceLines: [[5, 640, 32], [12, 260, 31.2]]
  }
];

cases.forEach(function (fixture) {
  test(fixture.name, function () {
    var order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    var checkout = pricing.computeTotals(order.items, order.coupon);
    var actual = invoice.computeInvoiceFigures(order);

    assert.deepStrictEqual([
      checkout.subtotal, checkout.discount, checkout.tax,
      checkout.cgst, checkout.sgst, checkout.total
    ], fixture.checkout, 'Pin the checkout comparison using the same items and coupon');
    assert.deepStrictEqual(checkout.lines.map(function (line) {
      return [line.gstPercent, line.discount, line.tax];
    }), fixture.checkoutLines, 'Pin checkout slab, allocated discount and GST per line');

    var expected = fixture.figures;
    assert.deepStrictEqual(actual, {
      subtotal: expected[0],
      discount: expected[1],
      tax: expected[2],
      cgst: expected[3],
      sgst: expected[4],
      total: expected[5],
      rows: order.items.map(function (item, index) {
        var line = fixture.invoiceLines[index];
        return {
          name: item.name,
          sku: item.sku,
          hsn: item.hsn,
          qty: item.qty,
          price: item.price,
          gstPercent: line[0],
          line: line[1],
          lineTax: line[2]
        };
      })
    }, 'Pin the complete invoice result, including current mismatches');
  });
});

test('invoice matches checkout for capped SAVE10 and mixed HSN GST slabs', function () {
  var order = {
    id: 1010,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { id: 7, name: 'Butter', price: 260, qty: 3, hsn: '0405' },
      { id: 12, name: 'Kokum syrup', price: 180, qty: 1, hsn: '2106' }
    ]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var actual = invoice.computeInvoiceFigures(order);
  var expected = {
    subtotal: 2240, discount: 150, tax: 177.27,
    cgst: 88.64, sgst: 88.63, total: 2267.27
  };

  Object.keys(expected).forEach(function (key) {
    assert.strictEqual(checkout[key], expected[key], 'Checkout ' + key);
    assert.strictEqual(actual[key], expected[key], 'Invoice ' + key);
  });
  assert.deepStrictEqual(actual.rows.map(function (row) {
    return [row.gstPercent, row.line, row.lineTax];
  }), [[5, 1280, 59.71], [12, 780, 87.33], [18, 180, 30.23]]);
  assert.deepStrictEqual(actual.rows.map(function (row) { return row.lineTax; }),
    checkout.lines.map(function (line) { return line.tax; }));

  order.total = checkout.total;
  var html = invoice.render(order);
  ['5%', '12%', '18%', '₹177.27', '-₹150.00', '₹2267.27'].forEach(function (value) {
    assert.ok(html.includes(value), 'Rendered invoice includes ' + value);
  });
  assert.ok(!html.includes('Accountant Reconciliation Notice'), 'No mismatch warning');
});
