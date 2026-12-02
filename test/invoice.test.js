var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 prints the 5% and 12% HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { price: 90, qty: 1, hsn: '1006' },
        { price: 260, qty: 2, hsn: '0405' }
      ]
    },
    printed: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 },
    billed: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 },
    printedLines: [{ gstPercent: 5, tax: 4.5 }, { gstPercent: 12, tax: 62.4 }],
    billedLines: [{ gstPercent: 5, tax: 4.5 }, { gstPercent: 12, tax: 62.4 }]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 before calculating invoice GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { price: 220, qty: 3, hsn: '1006' },
        { price: 180, qty: 2, hsn: '0713' }
      ]
    },
    printed: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    billed: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    printedLines: [{ gstPercent: 5, tax: 29.7 }, { gstPercent: 5, tax: 16.2 }],
    billedLines: [{ gstPercent: 5, tax: 29.7 }, { gstPercent: 5, tax: 16.2 }]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 honors the ₹150 SAVE10 cap on the invoice',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [{ price: 1120, qty: 2, hsn: '1508' }]
    },
    printed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    billed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    printedLines: [{ gstPercent: 5, tax: 104.5 }],
    billedLines: [{ gstPercent: 5, tax: 104.5 }]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { price: 90, qty: 2, hsn: '0902' },
        // Exercise a percentage-valued rate as well as the invoice default.
        { price: 160, qty: 2, hsn: '0901', gstRate: 18 }
      ]
    },
    printed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    billed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    printedLines: [{ gstPercent: 18, tax: 32.4 }, { gstPercent: 18, tax: 57.6 }],
    billedLines: [{ gstPercent: 18, tax: 32.4 }, { gstPercent: 18, tax: 57.6 }]
  }
];

cases.forEach(function (example) {
  test(example.name, function () {
    var { rows, ...printed } = invoice.computeInvoiceFigures(example.order);
    var { lines, taxable, ...billed } = pricing.computeTotals(example.order.items, example.order.coupon);

    assert.deepStrictEqual(printed, example.printed, 'invoice totals and GST split');
    assert.deepStrictEqual(billed, example.billed, 'checkout totals and GST split');
    assert.strictEqual(taxable, example.billed.subtotal - example.billed.discount, 'checkout taxable subtotal');

    var printedLines = rows.map(function (row) {
      return { gstPercent: row.gstPercent, tax: row.lineTax };
    });
    var billedLines = lines.map(function (line) {
      return { gstPercent: line.gstPercent, tax: line.tax };
    });
    assert.deepStrictEqual(printedLines, example.printedLines, 'invoice GST by line');
    assert.deepStrictEqual(billedLines, example.billedLines, 'checkout GST by line');
  });
});

test('invoice matches checkout for mixed GST slabs with a capped SAVE10 coupon', function () {
  var order = {
    id: 2001,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 500, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 1000, qty: 1, hsn: '0405' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  order.total = billed.total;

  var { rows, ...printed } = invoice.computeInvoiceFigures(order);
  assert.deepStrictEqual(printed, {
    subtotal: billed.subtotal,
    discount: 150,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total
  });
  assert.deepStrictEqual(rows.map(function (row) {
    return { gstPercent: row.gstPercent, tax: row.lineTax };
  }), [{ gstPercent: 5, tax: 46.25 }, { gstPercent: 12, tax: 111 }]);

  var html = invoice.render(order);
  assert.match(html, /Total GST\)<\/td><td class="r">₹157\.25/);
  assert.match(html, /Coupon Discount \(SAVE10\).*?-₹150\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2007\.25/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
