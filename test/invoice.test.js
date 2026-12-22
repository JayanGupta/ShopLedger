const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const mixedItems = [
  { id: 1, name: 'Rice', price: 100, qty: 10, hsn: '1006', gstRate: 5 },
  { id: 2, name: 'Ghee', price: 250, qty: 2, hsn: '0405', gstRate: 12 }
];

const cases = [
  {
    id: 1001, items: mixedItems, coupon: '',
    invoice: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610 },
    checkout: { subtotal: 1500, discount: 0, tax: 110, total: 1610 }
  },
  {
    id: 1002, items: mixedItems, coupon: 'SAVE10',
    invoice: { subtotal: 1500, discount: 150, tax: 99, cgst: 49.5, sgst: 49.5, total: 1449 },
    checkout: { subtotal: 1500, discount: 150, tax: 99, total: 1449 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1240, qty: 1, hsn: '1006', gstRate: 5 },
      { id: 2, name: 'Ghee', price: 1000, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 169.81, cgst: 84.91, sgst: 84.9, total: 2259.81 },
    checkout: { subtotal: 2240, discount: 150, tax: 169.81, total: 2259.81 }
  },
  {
    id: 1008, coupon: '',
    items: [
      { id: 3, name: 'Tea', price: 200, qty: 3, hsn: '0902', gstRate: 18 },
      { id: 4, name: 'Coffee', price: 400, qty: 1, hsn: '0901', gstRate: 18 }
    ],
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const fixture of cases) {
  test(`CURRENT BEHAVIOUR: invoice for #${fixture.id}`, () => {
    const order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    const result = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const { rows, ...figures } = result;
    assert.deepEqual(figures, fixture.invoice);
    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      fixture.checkout
    );
    assert.deepEqual(rows.map(row => row.gstPercent), fixture.items.map(item => item.gstRate));
  });
}

test('invoice matches checkout for HSN slabs and capped SAVE10', () => {
  const order = {
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { id: 7, name: 'Butter', price: 260, qty: 2, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1800, discount: 150, tax: 115.87, total: 1765.87 }
  );
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(result[key], checkout[key], key);
  }
  assert.deepEqual(result.rows.map(row => [row.hsn, row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.hsn, line.gstPercent, line.tax]));
});
