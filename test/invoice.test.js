'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, sku, hsn, price, qty) {
  return {
    name: name,
    sku: sku,
    hsn: hsn,
    price: price,
    qty: qty,
    // Stored orders from routes/orders.js have HSN but no gstRate.
    gstRate: undefined
  };
}

const cases = [
  {
    name: 'FIXED BEHAVIOUR: #1001 mixed 5% and 12% items without coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        item('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
        item('A2 Gir Cow Ghee 500ml', 'DRY-001', '0405', 450, 1)
      ]
    },
    invoice: { subtotal: 1090, discount: 0, tax: 86, total: 1176, gst: [5, 12] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    name: 'FIXED BEHAVIOUR: #1002 SAVE10 on ₹1,020 subtotal',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        item('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
        item('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
      ]
    },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, gst: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'FIXED BEHAVIOUR: #1004 SAVE10 applies the ₹150 cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)]
    },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, gst: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'FIXED BEHAVIOUR: #1008 all 18% items without coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        item('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
        item('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
      ]
    },
    invoice: { subtotal: 500, discount: 0, tax: 90, total: 590, gst: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, function () {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      total: invoiceFigures.total,
      gst: invoiceFigures.rows.map(function (row) { return row.gstPercent; })
    }, scenario.invoice);

    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    }, scenario.checkout);
  });
}

for (const scenario of cases) {
  test('REGRESSION: invoice matches checkout for order #' + scenario.order.id, function () {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      lines: invoiceFigures.rows.map(function (row) {
        return { gstPercent: row.gstPercent, tax: row.lineTax };
      })
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      lines: checkoutFigures.lines.map(function (line) {
        return { gstPercent: line.gstPercent, tax: line.tax };
      })
    });
  });
}
