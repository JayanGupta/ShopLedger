var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// In-memory analogues, not database fixtures. The #1001 analogue deliberately
// uses the requested 5%/12% mix. Checkout lines omit gstRate; undefined here
// exercises HSN resolution rather than an explicit rate override.
function item(id, price, qty, hsn) {
  return { id: id, name: 'Item ' + id, sku: 'SKU-' + id,
    price: price, qty: qty, hsn: hsn, gstRate: undefined };
}

var cases = [
  {
    name: '#1001 mixed HSN slabs match checkout',
    order: { id: 1001, coupon: '', items: [item(2, 165, 2, '0713'), item(7, 260, 1, '0405')] },
    invoiceTotals: [590, 0, 47.7, 23.85, 23.85, 637.7],
    checkoutTotals: [590, 0, 47.7, 23.85, 23.85, 637.7],
    rows: [[5, 330, 16.5], [12, 260, 31.2]]
  },
  {
    name: '#1002 SAVE10 discounts before GST',
    order: { id: 1002, coupon: 'SAVE10', items: [item(1, 640, 1, '1006'), item(4, 190, 2, '1512')] },
    invoiceTotals: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    checkoutTotals: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    rows: [[5, 640, 28.8], [5, 380, 17.1]]
  },
  {
    name: '#1004 SAVE10 respects the discount cap',
    order: { id: 1004, coupon: 'SAVE10', items: [item(5, 1120, 2, '1508')] },
    invoiceTotals: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    checkoutTotals: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    rows: [[5, 2240, 104.5]]
  },
  {
    name: '#1008 all 18% without a coupon agrees with checkout',
    order: { id: 1008, coupon: '', items: [item(8, 140, 1, '0902'), item(12, 180, 2, '2106')] },
    invoiceTotals: [500, 0, 90, 45, 45, 590],
    checkoutTotals: [500, 0, 90, 45, 45, 590],
    rows: [[18, 140, 25.2], [18, 360, 64.8]]
  }
];

function totals(figures) {
  return [figures.subtotal, figures.discount, figures.tax,
    figures.cgst, figures.sgst, figures.total];
}

cases.forEach(function (fixture) {
  test('CURRENT BEHAVIOUR: ' + fixture.name, function () {
    var order = fixture.order;
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepStrictEqual(totals(actual), fixture.invoiceTotals);
    assert.deepStrictEqual(totals(checkout), fixture.checkoutTotals);
    assert.deepStrictEqual(actual.rows, order.items.map(function (it, index) {
      var expected = fixture.rows[index];
      return { name: it.name, sku: it.sku, hsn: it.hsn, qty: it.qty,
        price: it.price, gstPercent: expected[0], line: expected[1], lineTax: expected[2] };
    }));
  });
});

test('Invoice totals, line GST and rendered amounts match checkout', function () {
  cases.forEach(function (fixture) {
    var order = fixture.order;
    var checkout = pricing.computeTotals(order.items, order.coupon);
    var actual = invoice.computeInvoiceFigures(order);
    assert.deepStrictEqual(totals(actual), totals(checkout), 'Totals for #' + order.id);
    actual.rows.forEach(function (row, index) {
      var line = checkout.lines[index];
      assert.deepStrictEqual([row.gstPercent, row.line, row.lineTax],
        [line.gstPercent, line.gross, line.tax], 'Line GST for #' + order.id);
    });
    var html = invoice.render(Object.assign({}, order, { total: checkout.total }));
    assert.ok(html.includes('Invoice Total</td><td class="r">₹' + checkout.total.toFixed(2)));
    assert.ok(html.includes('CGST + SGST (Total GST)</td><td class="r">₹' + checkout.tax.toFixed(2)));
    assert.ok(!html.includes('Accountant Reconciliation Notice:'));
  });
});
