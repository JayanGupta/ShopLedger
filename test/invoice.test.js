const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Item values and coupons are copied from the saved orders in data/db.json.
// gstRate is null because these persisted order lines do not have that field.
const orders = {
  1001: {
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2, gstRate: null },
      { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2, gstRate: null }
    ],
    stored: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  1002: {
    coupon: 'SAVE10',
    items: [
      { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1, gstRate: null },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2, gstRate: null }
    ],
    stored: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  1004: {
    coupon: 'SAVE10',
    items: [
      { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2, gstRate: null }
    ],
    stored: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  1007: {
    coupon: '',
    items: [
      { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 450, qty: 2, gstRate: null },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2, gstRate: null }
    ],
    stored: { subtotal: 1280, discount: 0, tax: 127, total: 1407 }
  },
  1008: {
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1, gstRate: null },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2, gstRate: null }
    ],
    stored: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
};

function figures(value) {
  return {
    subtotal: value.subtotal,
    discount: value.discount,
    tax: value.tax,
    total: value.total
  };
}

for (const id of [1001, 1002, 1004, 1007, 1008]) {
  test(`REGRESSION: order #${id} invoice matches checkout figures`, () => {
    const order = orders[id];
    const currentInvoice = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(figures(checkout), order.stored);
    assert.deepEqual(figures(currentInvoice), figures(checkout));
    assert.equal(currentInvoice.cgst, checkout.cgst);
    assert.equal(currentInvoice.sgst, checkout.sgst);
    assert.deepEqual(
      currentInvoice.rows.map(({ hsn, gstPercent, line, lineTax }) => ({ hsn, gstPercent, gross: line, tax: lineTax })),
      checkout.lines.map(({ hsn, gstPercent, gross, tax }) => ({ hsn, gstPercent, gross, tax }))
    );
  });
}
