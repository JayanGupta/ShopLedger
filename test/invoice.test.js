const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    coupon: '',
    items: [
      { name: 'Rice', price: 280, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 330, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 610, discount: 0, tax: 53.6, cgst: 26.8, sgst: 26.8, total: 663.6, rows: [[5, 14], [12, 39.6]] },
    checkout: { subtotal: 610, discount: 0, tax: 53.6, total: 663.6, rows: [[5, 14], [12, 39.6]] }
  },
  {
    name: '#1002 SAVE10 on ₹1020',
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rows: [[5, 28.8], [5, 17.1]] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rows: [[5, 28.8], [5, 17.1]] }
  },
  {
    name: '#1004 SAVE10 on ₹2240 exceeds the cap',
    coupon: 'SAVE10',
    items: [
      { name: 'Ghee', price: 1400, qty: 1, hsn: '0405' },
      { name: 'Rice', price: 840, qty: 1, hsn: '1006' }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 195.94, cgst: 97.97, sgst: 97.97, total: 2285.94, rows: [[12, 156.75], [5, 39.19]] },
    checkout: { subtotal: 2240, discount: 150, tax: 195.94, total: 2285.94, rows: [[12, 156.75], [5, 39.19]] }
  },
  {
    name: '#1008 all 18%, no coupon',
    coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 1, hsn: '0902' },
      { name: 'Coffee', price: 60, qty: 2, hsn: '0901' }
    ],
    invoice: { subtotal: 260, discount: 0, tax: 46.8, cgst: 23.4, sgst: 23.4, total: 306.8, rows: [[18, 25.2], [18, 21.6]] },
    checkout: { subtotal: 260, discount: 0, tax: 46.8, total: 306.8, rows: [[18, 25.2], [18, 21.6]] }
  }
];

function invoiceSnapshot(figures) {
  const { subtotal, discount, tax, cgst, sgst, total } = figures;
  return { subtotal, discount, tax, cgst, sgst, total,
    rows: figures.rows.map(row => [row.gstPercent, row.lineTax]) };
}

function checkoutSnapshot(figures) {
  const { subtotal, discount, tax, total } = figures;
  return { subtotal, discount, tax, total,
    rows: figures.lines.map(row => [row.gstPercent, row.tax]) };
}

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: ' + fixture.name, () => {
    // Checkout-created items carry HSN but generally omit gstRate.
    const items = fixture.items;
    const invoiced = invoice.computeInvoiceFigures({ items, coupon: fixture.coupon });
    const billed = pricing.computeTotals(items, fixture.coupon);
    assert.deepStrictEqual(invoiceSnapshot(invoiced), fixture.invoice);
    assert.deepStrictEqual(checkoutSnapshot(billed), fixture.checkout);
  });
}

test('Invoice figures match checkout for mixed and discounted orders', () => {
  for (const fixture of cases) {
    const billed = pricing.computeTotals(fixture.items, fixture.coupon);
    const invoiced = invoice.computeInvoiceFigures({
      items: fixture.items,
      coupon: fixture.coupon
    });
    assert.deepStrictEqual({
      ...invoiceSnapshot(invoiced)
    }, {
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total,
      rows: billed.lines.map(row => [row.gstPercent, row.tax])
    }, fixture.name);
  }
});
