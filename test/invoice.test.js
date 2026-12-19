const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, name, sku, price, qty, hsn) {
  return { id, name, sku, price, qty, hsn, gstRate: undefined };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 uses each HSN slab',
    order: {
      items: [line(8, 'Assam CTC Masala Chai 250g', 'BEV-001', 140, 2, '0902'), line(2, 'Unpolished Toor Dal 1kg', 'GRN-002', 165, 2, '0713')],
      coupon: ''
    },
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9, gst: [18, 5] }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 before tax',
    order: {
      items: [line(1, 'Indrayani Basmati Rice 5kg', 'GRN-001', 640, 1, '1006'), line(4, 'Cold-Pressed Sunflower Oil 1L', 'OIL-001', 190, 2, '1512')],
      coupon: 'SAVE10'
    },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, gst: [5, 5] }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 applies the SAVE10 cap before tax',
    order: { items: [line(5, 'Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508')], coupon: 'SAVE10' },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, gst: [5] }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 matches checkout when every item is 18%',
    order: { items: [line(8, 'Assam CTC Masala Chai 250g', 'BEV-001', 140, 1, '0902'), line(12, 'Kokum Sherbet Concentrate 750ml', 'BEV-003', 180, 2, '2106')], coupon: '' },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590, gst: [18, 18] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const printed = invoice.computeInvoiceFigures(scenario.order);
    const billed = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: printed.subtotal,
      discount: printed.discount,
      tax: printed.tax,
      cgst: printed.cgst,
      sgst: printed.sgst,
      total: printed.total,
      gst: printed.rows.map((row) => row.gstPercent)
    }, { ...scenario.invoice });
    assert.deepEqual({
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      total: billed.total,
      gst: billed.lines.map((row) => row.gstPercent)
    }, { ...scenario.checkout });
  });
}

test('invoice matches checkout for HSN GST and capped coupon discount', () => {
  const items = [line(5, 'Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508')];
  const order = { items, coupon: 'SAVE10' };
  const printed = invoice.computeInvoiceFigures(order);
  const billed = pricing.computeTotals(items, order.coupon);

  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    cgst: printed.cgst,
    sgst: printed.sgst,
    total: printed.total,
    gst: printed.rows.map((row) => row.gstPercent)
  }, {
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total,
    gst: billed.lines.map((row) => row.gstPercent)
  });
});
