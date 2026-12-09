const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function figures({ subtotal, discount, tax, total }) {
  return { subtotal, discount, tax, total };
}

const examples = [
  {
    id: 1001,
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 2 },
      { name: 'Dal', hsn: '0713', price: 165, qty: 2 }
    ],
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
    ],
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }],
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1007,
    items: [
      { name: 'Ghee', hsn: '0405', price: 450, qty: 2 },
      { name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
    ],
    checkout: { subtotal: 1280, discount: 0, tax: 127, total: 1407 }
  },
  {
    id: 1008,
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 1 },
      { name: 'Concentrate', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
    ],
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    printed: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const { id, items, coupon = '', checkout, printed = checkout } of examples) {
  const prefix = id === 1008 ? 'CURRENT BEHAVIOUR: ' : '';
  test(`${prefix}invoice #${id} totals match checkout`, () => {
    assert.deepEqual(figures(pricing.computeTotals(items, coupon)), checkout);
    assert.deepEqual(figures(invoice.computeInvoiceFigures({ items, coupon })), printed);
  });
}

test('invoice GST rows match the discounted pricing lines and honor a zero-rate override', () => {
  const { items, coupon } = examples.find(({ id }) => id === 1002);
  const orderItems = [...items, { name: 'Zero-rated item', hsn: '0902', price: 10, qty: 1, gstRate: 0 }];
  const checkout = pricing.computeTotals(orderItems, coupon);
  const result = invoice.computeInvoiceFigures({ items: orderItems, coupon });

  assert.deepEqual(
    result.rows.map(({ gstPercent, line, lineTax }) => [gstPercent, line, lineTax]),
    checkout.lines.map(({ gstPercent, gross, tax }) => [gstPercent, gross, tax])
  );
  assert.deepEqual([result.cgst, result.sgst, result.tax], [checkout.cgst, checkout.sgst, checkout.tax]);
});
