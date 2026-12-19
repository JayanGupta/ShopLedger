const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'Invoice matches checkout HSN GST slabs for #1001',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Assam CTC Masala Chai 250g', sku: 'TEA-008', hsn: '0902', price: 180, qty: 2 },
        { name: 'Unpolished Toor Dal 1kg', sku: 'DAL-002', hsn: '0713', price: 250, qty: 1 }
      ]
    },
    expected: { subtotal: 610, discount: 0, tax: 77.3, cgst: 38.65, sgst: 38.65, total: 687.3, gstPercents: [18, 5] }
  },
  {
    name: 'Invoice matches checkout SAVE10 pre-tax discount for #1002',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
        { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-004', hsn: '1512', price: 380, qty: 1 }
      ]
    },
    expected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gstPercents: [5, 5] }
  },
  {
    name: 'Invoice matches checkout SAVE10 cap for #1004',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-005', hsn: '1508', price: 2240, qty: 1 }
      ]
    },
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gstPercents: [5] }
  },
  {
    name: 'Invoice matches checkout for #1008 all-18% order without coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Assam CTC Masala Chai 250g', sku: 'TEA-008', hsn: '0902', price: 180, qty: 2 },
        { name: 'Kokum Sherbet Concentrate 750ml', sku: 'SYR-012', hsn: '2106', price: 140, qty: 1 }
      ]
    },
    expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gstPercents: [18, 18] }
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
      gstPercents: invoiceFigures.rows.map((row) => row.gstPercent)
    }, scenario.expected);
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
    });
  });
}

