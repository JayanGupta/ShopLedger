const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  return { id, name, hsn, price, qty, gstRate: undefined };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 invoice resolves 18% and 5% HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 2),
        item(2, 'Unpolished Toor Dal 1kg', '0713', 165, 2)
      ]
    },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    invoice: { gstPercents: [18, 5], subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before HSN GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        item(1, 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
        item(4, 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
      ]
    },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    invoice: { gstPercents: [5, 5], subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 invoice respects SAVE10 maximum discount',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item(5, 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)]
    },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    invoice: { gstPercents: [5], subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% invoice matches checkout without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 1),
        item(12, 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
      ]
    },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    invoice: { gstPercents: [18, 18], subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      scenario.checkout
    );
    assert.deepEqual(actualInvoice.rows.map((row) => row.gstPercent), scenario.invoice.gstPercents);
    assert.equal(actualInvoice.subtotal, scenario.invoice.subtotal);
    assert.equal(actualInvoice.discount, scenario.invoice.discount);
    assert.equal(actualInvoice.tax, scenario.invoice.tax);
    assert.equal(actualInvoice.total, scenario.invoice.total);
  });
}

test('invoice matches checkout subtotal, discount, GST slabs, and total for every modeled order', () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);

    assert.equal(actualInvoice.subtotal, checkout.subtotal, `${scenario.order.id} subtotal`);
    assert.equal(actualInvoice.discount, checkout.discount, `${scenario.order.id} discount`);
    assert.equal(actualInvoice.tax, checkout.tax, `${scenario.order.id} GST`);
    assert.equal(actualInvoice.cgst, checkout.cgst, `${scenario.order.id} CGST`);
    assert.equal(actualInvoice.sgst, checkout.sgst, `${scenario.order.id} SGST`);
    assert.equal(actualInvoice.total, checkout.total, `${scenario.order.id} total`);
    assert.deepEqual(
      actualInvoice.rows.map((row) => row.gstPercent),
      checkout.lines.map((line) => line.gstPercent),
      `${scenario.order.id} per-line GST slabs`
    );
  }
});
