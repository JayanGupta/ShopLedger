const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  return { id, name, sku: 'SKU-' + id, hsn, price, qty, gstRate: undefined };
}

function assertCurrent(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    },
    expectedInvoice
  );
  assert.deepEqual(
    {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    },
    expectedCheckout
  );
}

test('CURRENT BEHAVIOUR: order #1001 invoice uses the 18% and 5% HSN slabs', function () {
  assertCurrent({
    items: [
      item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 2),
      item(2, 'Unpolished Toor Dal 1kg', '0713', 165, 2)
    ],
    coupon: ''
  }, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    cgst: 33.45,
    sgst: 33.45,
    total: 676.9,
    rows: [
      { gstPercent: 18, line: 280, lineTax: 50.4 },
      { gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  }, { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('CURRENT BEHAVIOUR: order #1002 SAVE10 reduces taxable value before GST', function () {
  assertCurrent({
    items: [
      item(1, 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
      item(4, 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
    ],
    coupon: 'SAVE10'
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { gstPercent: 5, line: 640, lineTax: 28.8 },
      { gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('CURRENT BEHAVIOUR: order #1004 SAVE10 respects its ₹150 cap', function () {
  assertCurrent({
    items: [item(5, 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)],
    coupon: 'SAVE10'
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
  }, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: order #1008 invoice and checkout both use 18% GST', function () {
  assertCurrent({
    items: [
      item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 1),
      item(12, 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
    ],
    coupon: ''
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { gstPercent: 18, line: 140, lineTax: 25.2 },
      { gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('invoice matches checkout HSN tax, capped discount, and totals for all representative orders', function () {
  const orders = [
    {
      id: 1001,
      items: [
        item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 2),
        item(2, 'Unpolished Toor Dal 1kg', '0713', 165, 2)
      ],
      coupon: '',
      expected: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9, rates: [18, 5] }
    },
    {
      id: 1002,
      items: [
        item(1, 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
        item(4, 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
      ],
      coupon: 'SAVE10',
      expected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] }
    },
    {
      id: 1004,
      items: [item(5, 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)],
      coupon: 'SAVE10',
      expected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] }
    },
    {
      id: 1008,
      items: [
        item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 1),
        item(12, 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
      ],
      coupon: '',
      expected: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18] }
    }
  ];

  orders.forEach(function (order) {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map(function (row) { return row.gstPercent; }),
      lineTaxes: invoiceFigures.rows.map(function (row) { return row.lineTax; })
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rates: checkoutFigures.lines.map(function (line) { return line.gstPercent; }),
      lineTaxes: checkoutFigures.lines.map(function (line) { return line.tax; })
    }, 'order #' + order.id + ' invoice should match checkout');

    assert.equal(invoiceFigures.subtotal, order.expected.subtotal, 'order #' + order.id + ' subtotal');
    assert.equal(invoiceFigures.discount, order.expected.discount, 'order #' + order.id + ' discount');
    assert.equal(invoiceFigures.tax, order.expected.tax, 'order #' + order.id + ' GST');
    assert.equal(invoiceFigures.total, order.expected.total, 'order #' + order.id + ' total');
    assert.deepEqual(invoiceFigures.rows.map(function (row) { return row.gstPercent; }), order.expected.rates);
  });
});
