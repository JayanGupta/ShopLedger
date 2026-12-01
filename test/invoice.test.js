const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Existing order snapshots contain HSN and do not persist gstRate. Keep the
// field explicit as null to model that legacy shape and pin current fallback.
function item(name, price, qty, hsn) {
  return { name, sku: name, price, qty, hsn, gstRate: null };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 18% HSN slabs without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        item('Assam CTC Masala Chai 250g', 140, 2, '0902'),
        item('Unpolished Toor Dal 1kg', 165, 2, '0713')
      ]
    },
    expectedInvoice: {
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
    },
    expectedCheckout: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 to subtotal before 5% HSN GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        item('Indrayani Basmati Rice 5kg', 640, 1, '1006'),
        item('Cold-Pressed Sunflower Oil 1L', 190, 2, '1512')
      ]
    },
    expectedInvoice: {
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
    },
    expectedCheckout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 invoice applies SAVE10 cap and 5% HSN slab',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508')]
    },
    expectedInvoice: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
    },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 invoice and checkout agree for all-18% items without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        item('Assam CTC Masala Chai 250g', 140, 1, '0902'),
        item('Kokum Sherbet Concentrate 750ml', 180, 2, '2106')
      ]
    },
    expectedInvoice: {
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
    },
    expectedCheckout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  }
];

function invoiceSummary(order) {
  const result = invoice.computeInvoiceFigures(order);
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total,
    rows: result.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
  };
}

function checkoutSummary(order) {
  const result = pricing.computeTotals(order.items, order.coupon);
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceResult = invoice.computeInvoiceFigures(scenario.order);
    const checkoutResult = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(invoiceSummary(scenario.order), scenario.expectedInvoice);
    assert.deepEqual({
      subtotal: checkoutResult.subtotal,
      discount: checkoutResult.discount,
      tax: checkoutResult.tax,
      cgst: checkoutResult.cgst,
      sgst: checkoutResult.sgst,
      total: checkoutResult.total
    }, scenario.expectedCheckout);

    // Both calculators receive the same in-memory item and coupon inputs.
    assert.equal(invoiceResult.subtotal, checkoutResult.subtotal);
  });
}

test('INVOICE MATCHES CHECKOUT: #1004 uses the HSN slab and capped pre-tax coupon', () => {
  const order = cases[2].order;
  const invoiceResult = invoice.computeInvoiceFigures(order);
  const checkoutResult = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceResult.subtotal,
    discount: invoiceResult.discount,
    tax: invoiceResult.tax,
    cgst: invoiceResult.cgst,
    sgst: invoiceResult.sgst,
    total: invoiceResult.total,
    rows: invoiceResult.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
  }, {
    subtotal: checkoutResult.subtotal,
    discount: checkoutResult.discount,
    tax: checkoutResult.tax,
    cgst: checkoutResult.cgst,
    sgst: checkoutResult.sgst,
    total: checkoutResult.total,
    rows: checkoutResult.lines.map(({ gstPercent, gross, tax }) => ({ gstPercent, line: gross, lineTax: tax }))
  });
});
