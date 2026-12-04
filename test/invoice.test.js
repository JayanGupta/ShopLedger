const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, name, price, qty, hsn, gstRate) {
  return { id, name, sku: `SKU-${id}`, price, qty, hsn, gstRate };
}

const cases = [
  {
    name: '1001',
    items: [
      line(8, 'Assam CTC Masala Chai 250g', 140, 2, '0902', 18),
      line(2, 'Unpolished Toor Dal 1kg', 165, 2, '0713', 5)
    ],
    coupon: '',
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
  },
  {
    name: '1002',
    items: [
      line(1, 'Indrayani Basmati Rice 5kg', 640, 1, '1006', 5),
      line(4, 'Cold-Pressed Sunflower Oil 1L', 190, 2, '1512', 5)
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  },
  {
    name: '1004',
    items: [line(5, 'Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5)],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    name: '1008',
    items: [
      line(8, 'Assam CTC Masala Chai 250g', 140, 1, '0902', 18),
      line(12, 'Kokum Sherbet Concentrate 750ml', 180, 2, '2106', 18)
    ],
    coupon: '',
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  }
];

for (const scenario of cases) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${scenario.name}`, () => {
    const order = { id: Number(scenario.name), items: scenario.items, coupon: scenario.coupon };
    const actualInvoice = invoice.computeInvoiceFigures(order);
    const actualCheckout = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual({
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      cgst: actualInvoice.cgst,
      sgst: actualInvoice.sgst,
      total: actualInvoice.total,
      gst: actualInvoice.rows.map((row) => row.gstPercent)
    }, scenario.invoice);
    assert.deepEqual({
      subtotal: actualCheckout.subtotal,
      discount: actualCheckout.discount,
      tax: actualCheckout.tax,
      cgst: actualCheckout.cgst,
      sgst: actualCheckout.sgst,
      total: actualCheckout.total
    }, scenario.checkout);
  });
}

test('CORRECT BEHAVIOUR: invoice matches checkout GST, discount, and total', () => {
  for (const scenario of cases) {
    const order = { id: Number(scenario.name), items: scenario.items, coupon: scenario.coupon };
    const actualInvoice = invoice.computeInvoiceFigures(order);
    const actualCheckout = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual({
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      cgst: actualInvoice.cgst,
      sgst: actualInvoice.sgst,
      total: actualInvoice.total,
      gst: actualInvoice.rows.map((row) => row.gstPercent)
    }, {
      subtotal: actualCheckout.subtotal,
      discount: actualCheckout.discount,
      tax: actualCheckout.tax,
      cgst: actualCheckout.cgst,
      sgst: actualCheckout.sgst,
      total: actualCheckout.total,
      gst: actualCheckout.lines.map((line) => line.gstPercent)
    }, `invoice/checkout mismatch for order #${scenario.name}`);
  }
});
