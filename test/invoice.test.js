const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 invoice uses checkout HSN GST for 5% and 12% items',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', gstRate: null, price: 165, qty: 2 },
        { name: 'A2 Gir Cow Ghee 500ml', sku: 'DRY-001', hsn: '0405', gstRate: null, price: 450, qty: 1 }
      ]
    },
    expectedInvoice: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5, rates: [5, 12] },
    expectedCheckout: { subtotal: 780, discount: 0, tax: 70.5, total: 850.5, rates: [5, 12] }
  },
  {
    name: '#1002 invoice applies SAVE10 to subtotal before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', gstRate: null, price: 640, qty: 1 },
        { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', gstRate: null, price: 190, qty: 2 }
      ]
    },
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5] },
    expectedCheckout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] }
  },
  {
    name: '#1004 invoice applies the SAVE10 maximum discount before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', gstRate: null, price: 1120, qty: 2 }
      ]
    },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] }
  },
  {
    name: '#1007 invoice uses checkout HSN GST for 12% and 5% items',
    order: {
      id: 1007,
      coupon: '',
      items: [
        { name: 'A2 Gir Cow Ghee 500ml', sku: 'DRY-001', hsn: '0405', gstRate: null, price: 450, qty: 2 },
        { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', gstRate: null, price: 190, qty: 2 }
      ]
    },
    expectedInvoice: { subtotal: 1280, discount: 0, tax: 127, cgst: 63.5, sgst: 63.5, total: 1407, rates: [12, 5] },
    expectedCheckout: { subtotal: 1280, discount: 0, tax: 127, total: 1407, rates: [12, 5] }
  },
  {
    name: '#1008 all-18% order matches invoice and checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', gstRate: null, price: 140, qty: 1 },
        { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', gstRate: null, price: 180, qty: 2 }
      ]
    },
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18] },
    expectedCheckout: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      {
        subtotal: actualInvoice.subtotal,
        discount: actualInvoice.discount,
        tax: actualInvoice.tax,
        cgst: actualInvoice.cgst,
        sgst: actualInvoice.sgst,
        total: actualInvoice.total,
        rates: actualInvoice.rows.map((row) => row.gstPercent)
      },
      scenario.expectedInvoice
    );
    assert.deepEqual(
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        total: checkout.total,
        rates: checkout.lines.map((line) => line.gstPercent)
      },
      scenario.expectedCheckout
    );
  });
}

test('invoice matches checkout totals and per-line HSN GST for every reference order', () => {
  for (const scenario of cases) {
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      {
        subtotal: actualInvoice.subtotal,
        discount: actualInvoice.discount,
        tax: actualInvoice.tax,
        cgst: actualInvoice.cgst,
        sgst: actualInvoice.sgst,
        total: actualInvoice.total
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        cgst: checkout.cgst,
        sgst: checkout.sgst,
        total: checkout.total
      },
      `invoice totals should match order #${scenario.order.id}`
    );
    assert.deepEqual(
      actualInvoice.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      `invoice line GST should match order #${scenario.order.id}`
    );
  }
});
