'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function order(id, coupon, items) {
  return { id, coupon, items };
}

// These items mirror the persisted order-line shape: hsn is present, while
// gstRate is absent in saved orders (represented explicitly as undefined here).
const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 uses 5% and 18% HSN GST like checkout',
    order: order(1001, '', [
      { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2, gstRate: undefined },
      { name: 'Unpolished Toor Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2, gstRate: undefined }
    ]),
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gstPercents: [18, 5] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 to subtotal before tax like checkout',
    order: order(1002, 'SAVE10', [
      { name: 'Indrayani Basmati Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
      { name: 'Cold-Pressed Sunflower Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: undefined }
    ]),
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gstPercents: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 applies the SAVE10 cap before tax like checkout',
    order: order(1004, 'SAVE10', [
      { name: 'Cold-Pressed Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: undefined }
    ]),
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gstPercents: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% no-coupon invoice matches checkout',
    order: order(1008, '', [
      { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: undefined },
      { name: 'Kokum Sherbet Concentrate', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: undefined }
    ]),
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gstPercents: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      gstPercents: invoiceFigures.rows.map(row => row.gstPercent)
    }, scenario.invoice);
    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }, scenario.checkout);
  });
}


test('FIXED BEHAVIOUR: invoice figures and line GST match checkout for all four orders', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }, `totals for order #${scenario.order.id}`);

    assert.deepEqual(invoiceFigures.rows.map(row => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map(line => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      `line GST for order #${scenario.order.id}`);
  }
});

