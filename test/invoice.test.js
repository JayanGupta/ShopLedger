'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, price, qty, hsn, gstRate) {
  return { name, sku, price, qty, hsn, gstRate };
}

function checkCurrent(name, items, coupon, expectedInvoice, expectedCheckout) {
  test(name, function () {
    const order = { items, coupon };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(items, coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(function (row) {
        return { hsn: row.hsn, gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
      })
    }, expectedInvoice);

    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }, expectedCheckout);
  });
}

test('INVOICE SHOULD MATCH checkout HSN slabs, capped pre-tax discount, and billed total', function () {
  const items = [
    line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508'),
    line('A2 Gir Cow Ghee 500ml', 'DRY-001', 450, 2, '0405')
  ];
  const coupon = 'SAVE10';
  const order = { items, coupon };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(items, coupon);

  const invoiceSummary = {
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map(function (row) {
      return { hsn: row.hsn, gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
    })
  };
  const expected = {
    subtotal: 3140, discount: 150, tax: 209.49, cgst: 104.75, sgst: 104.74, total: 3199.49,
    rows: [
      { hsn: '1508', gstPercent: 5, line: 2240, lineTax: 106.65 },
      { hsn: '0405', gstPercent: 12, line: 900, lineTax: 102.84 }
    ]
  };
  assert.deepEqual(invoiceSummary, expected);
  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total
  }, { subtotal: 3140, discount: 150, tax: 209.49, cgst: 104.75, sgst: 104.74, total: 3199.49 });
});

checkCurrent(
  'CURRENT BEHAVIOUR: #1001 mixed 18% and 5% items without a coupon',
  [
    line('Assam CTC Masala Chai 250g', 'BEV-001', 140, 2, '0902', 18),
    line('Unpolished Toor Dal 1kg', 'GRN-002', 165, 2, '0713', 5)
  ],
  '',
  {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9,
    rows: [
      { hsn: '0902', gstPercent: 18, line: 280, lineTax: 50.4 },
      { hsn: '0713', gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  },
  { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
);

checkCurrent(
  'CURRENT BEHAVIOUR: #1002 SAVE10 invoice figures match the checkout discount and GST',
  [
    line('Indrayani Basmati Rice 5kg', 'GRN-001', 640, 1, '1006', 5),
    line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', 190, 2, '1512', 5)
  ],
  'SAVE10',
  {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 640, lineTax: 28.8 },
      { hsn: '1512', gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  },
  { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
);

checkCurrent(
  'CURRENT BEHAVIOUR: #1004 SAVE10 respects its configured cap before GST',
  [line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508', 5)],
  'SAVE10',
  {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [{ hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.5 }]
  },
  { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
);

checkCurrent(
  'CURRENT BEHAVIOUR: #1008 all 18% items without a coupon',
  [
    line('Assam CTC Masala Chai 250g', 'BEV-001', 140, 1, '0902', 18),
    line('Kokum Sherbet Concentrate 750ml', 'BEV-003', 180, 2, '2106', 18)
  ],
  '',
  {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [
      { hsn: '0902', gstPercent: 18, line: 140, lineTax: 25.2 },
      { hsn: '2106', gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  },
  { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
);
