const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 mixed 18% and 5% HSN slabs without coupon',
    order: { id: 1001, coupon: '', items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', price: 140, qty: 2, hsn: '0902' },
      { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', price: 165, qty: 2, hsn: '0713' }
    ] },
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 },
    rates: [18, 5], taxes: [50.4, 16.5],
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: '#1002 SAVE10 before GST',
    order: { id: 1002, coupon: 'SAVE10', items: [
      { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', price: 640, qty: 1, hsn: '1006' },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', price: 190, qty: 2, hsn: '1512' }
    ] },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    rates: [5, 5], taxes: [28.8, 17.1],
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: '#1004 SAVE10 cap on 2240 groundnut oil',
    order: { id: 1004, coupon: 'SAVE10', items: [
      { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', price: 1120, qty: 2, hsn: '1508' }
    ] },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    rates: [5], taxes: [104.5],
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18 percent without coupon',
    order: { id: 1008, coupon: '', items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', price: 140, qty: 1, hsn: '0902' },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', price: 180, qty: 2, hsn: '2106' }
    ] },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    rates: [18, 18], taxes: [25.2, 64.8],
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const example of cases) {
  test('CURRENT BEHAVIOUR: ' + example.name, () => {
    const figures = invoice.computeInvoiceFigures(example.order);
    const checkout = pricing.computeTotals(example.order.items, example.order.coupon);
    const { rows, ...summary } = figures;
    assert.deepEqual(summary, example.invoice);
    assert.deepEqual(rows.map(row => row.gstPercent), example.rates);
    assert.deepEqual(rows.map(row => row.lineTax), example.taxes);
    const { subtotal, discount, tax, total } = checkout;
    assert.deepEqual({ subtotal, discount, tax, total }, example.checkout);
  });
}

test('CHECKOUT MATCH: invoice figures and line GST match checkout', () => {
  for (const example of cases) {
    const figures = invoice.computeInvoiceFigures(example.order);
    const checkout = pricing.computeTotals(example.order.items, example.order.coupon);
    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(figures[key], checkout[key], example.name + ' ' + key);
    }
    assert.deepEqual(
      figures.rows.map(row => [row.gstPercent, row.lineTax]),
      checkout.lines.map(line => [line.gstPercent, line.tax]),
      example.name + ' line GST'
    );
  }
});
