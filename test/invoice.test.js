var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

// Leave gstRate undefined to model HSN-only order lines. The 18% case also
// includes an explicit percentage to characterize that input.
function item(id, price, qty, hsn, gstRate) {
  return { id: id, price: price, qty: qty, hsn: hsn, gstRate: gstRate };
}

function totals(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

var cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 matches recorded GST at 18% and 5%',
    order: { id: 1001, items: [item(8, 140, 2, '0902'), item(2, 165, 2, '0713')], coupon: '' },
    invoice: { subtotal: 610, discount: 0, tax: 66.90, cgst: 33.45, sgst: 33.45, total: 676.90 },
    invoiceLines: [{ gstPercent: 18, tax: 50.40 }, { gstPercent: 5, tax: 16.50 }],
    billed: { subtotal: 610, discount: 0, tax: 66.90, cgst: 33.45, sgst: 33.45, total: 676.90 },
    billedLines: [{ gstPercent: 18, tax: 50.40 }, { gstPercent: 5, tax: 16.50 }]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST',
    order: { id: 1002, items: [item(1, 640, 1, '1006'), item(4, 190, 2, '1512')], coupon: 'SAVE10' },
    invoice: { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 },
    invoiceLines: [{ gstPercent: 5, tax: 28.80 }, { gstPercent: 5, tax: 17.10 }],
    billed: { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 },
    billedLines: [{ gstPercent: 5, tax: 28.80 }, { gstPercent: 5, tax: 17.10 }]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 applies the ₹150 SAVE10 cap on the invoice',
    order: { id: 1004, items: [item(5, 1120, 2, '1508')], coupon: 'SAVE10' },
    invoice: { subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50 },
    invoiceLines: [{ gstPercent: 5, tax: 104.50 }],
    billed: { subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50 },
    billedLines: [{ gstPercent: 5, tax: 104.50 }]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 matches billed totals at 18% without a coupon',
    order: { id: 1008, items: [item(8, 140, 1, '0902'), item(12, 160, 2, '2106', 18)], coupon: '' },
    invoice: { subtotal: 460, discount: 0, tax: 82.80, cgst: 41.40, sgst: 41.40, total: 542.80 },
    invoiceLines: [{ gstPercent: 18, tax: 25.20 }, { gstPercent: 18, tax: 57.60 }],
    billed: { subtotal: 460, discount: 0, tax: 82.80, cgst: 41.40, sgst: 41.40, total: 542.80 },
    billedLines: [{ gstPercent: 18, tax: 25.20 }, { gstPercent: 18, tax: 57.60 }]
  }
];

cases.forEach(function (example) {
  test(example.name, function () {
    var order = example.order;
    var printed = invoice.computeInvoiceFigures(order);
    var billed = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(totals(printed), example.invoice, 'invoice totals and GST split');
    assert.deepStrictEqual(printed.rows.map(function (row) {
      return { gstPercent: row.gstPercent, tax: row.lineTax };
    }), example.invoiceLines, 'invoice GST by line');

    assert.deepStrictEqual(totals(billed), example.billed, 'checkout totals and GST split');
    assert.deepStrictEqual(billed.lines.map(function (line) {
      return { gstPercent: line.gstPercent, tax: line.tax };
    }), example.billedLines, 'checkout GST by line');
  });
});

test('invoice matches checkout for mixed HSN slabs with a capped coupon', function () {
  var order = {
    id: 9001,
    items: [item(5, 1120, 1, '1508'), item(6, 560, 2, '0405')],
    coupon: 'SAVE10',
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    total: 2267.65
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual(totals(billed), {
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    cgst: 88.83,
    sgst: 88.82,
    total: 2267.65
  });
  assert.deepStrictEqual(totals(printed), totals(billed));
  assert.deepStrictEqual(printed.rows.map(function (row) {
    return { gstPercent: row.gstPercent, tax: row.lineTax };
  }), [{ gstPercent: 5, tax: 52.25 }, { gstPercent: 12, tax: 125.40 }]);

  // The earlier #1008 characterization case uses a modeled cart with an
  // explicit rate. This snapshot covers the recorded order with HSN alone.
  var recordedOrder = {
    id: 1008,
    items: [item(8, 140, 1, '0902'), item(12, 180, 2, '2106')],
    coupon: '',
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590
  };
  var html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2267\.65/);
  assert.match(html, /GST\)<\/td><td class="r">₹177\.65/);
  assert.match(invoice.render(recordedOrder), /Invoice Total<\/td><td class="r">₹590\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

  var reconciled = reports.getGstReconciliation({ orders: [order, recordedOrder] });
  assert.equal(reconciled.totalChecked, 2);
  assert.equal(reconciled.mismatchCount, 0);

  var mismatchedOrder = Object.assign({}, order, { total: 2267.64 });
  assert.match(invoice.render(mismatchedOrder), /Accountant Reconciliation Notice/);
  var mismatch = reports.getGstReconciliation({ orders: [mismatchedOrder] });
  assert.equal(mismatch.mismatchCount, 1);
  assert.equal(mismatch.rows[0].delta, 0.01);
});
