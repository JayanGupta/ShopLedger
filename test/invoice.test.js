const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
      { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
    ],
    expected: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
    ],
    expected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
    ],
    expected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
    ],
    expected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

test('invoice figures match checkout for mixed GST slabs, coupons, and uncouponed orders', async (t) => {
  for (const order of cases) {
    await t.test(`order #${order.id}`, () => {
      const invoiceFigures = invoice.computeInvoiceFigures(order);
      const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

      for (const field of ['subtotal', 'discount', 'tax', 'total']) {
        assert.equal(invoiceFigures[field], checkoutFigures[field], `${field} matches checkout`);
        assert.equal(invoiceFigures[field], order.expected[field], `${field} matches billed amount`);
      }

      assert.deepEqual(
        invoiceFigures.rows.map((row) => row.gstPercent),
        checkoutFigures.lines.map((line) => line.gstPercent)
      );
    });
  }
});
