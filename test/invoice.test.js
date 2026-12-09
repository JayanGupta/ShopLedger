'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function line(id, name, price, qty, hsn) {
  return {
    id: id,
    name: name,
    price: price,
    qty: qty,
    hsn: hsn,
    // Persisted order lines have HSN but no explicit GST rate.
    gstRate: null
  };
}

var cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 mixed 18% and 5% HSN slabs without a coupon',
    order: {
      items: [
        line(8, 'Assam CTC Masala Chai 250g', 140, 2, '0902'),
        line(2, 'Unpolished Toor Dal 1kg', 165, 2, '0713')
      ],
      coupon: ''
    },
    expected: {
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
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 SAVE10 discount is applied before GST',
    order: {
      items: [
        line(1, 'Indrayani Basmati Rice 5kg', 640, 1, '1006'),
        line(4, 'Cold-Pressed Sunflower Oil 1L', 190, 2, '1512')
      ],
      coupon: 'SAVE10'
    },
    expected: {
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
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 SAVE10 discount respects the ₹150 cap',
    order: {
      items: [
        line(5, 'Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508')
      ],
      coupon: 'SAVE10'
    },
    expected: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rows: [
        { gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% items without a coupon',
    order: {
      items: [
        line(8, 'Assam CTC Masala Chai 250g', 140, 1, '0902'),
        line(12, 'Kokum Sherbet Concentrate 750ml', 180, 2, '2106')
      ],
      coupon: ''
    },
    expected: {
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
    }
  }
];

cases.forEach(function (scenario) {
  test(scenario.name, function () {
    var invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    var checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(function (row) {
        return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
      })
    }, scenario.expected);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(function (row) {
        return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
      })
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total,
      rows: checkoutFigures.lines.map(function (row) {
        return { gstPercent: row.gstPercent, line: row.gross, lineTax: row.tax };
      })
    });
  });
});

test('REGRESSION: invoice matches checkout for #1002 HSN slabs and SAVE10', function () {
  var order = cases[1].order;
  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    })
  }, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total,
    rows: checkoutFigures.lines.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.tax };
    })
  });
});

test('REGRESSION: invoice matches checkout for #1004 capped SAVE10', function () {
  var order = cases[2].order;
  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    })
  }, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total,
    rows: checkoutFigures.lines.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.tax };
    })
  });
});
