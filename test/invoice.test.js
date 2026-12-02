const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic carts follow the ticket scenarios. A missing gstRate mirrors saved
// order lines, which carry HSN but no explicit GST rate.
const cases = [
  {
    name: '#1001 invoice uses the 5% and 12% HSN slabs',
    order: {
      coupon: '',
      items: [
        { name: 'Rice', sku: 'RICE', price: 100, qty: 2, hsn: '1006' },
        { name: 'Ghee', sku: 'GHEE', price: 300, qty: 1, hsn: '0405' }
      ]
    },
    invoice: { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    invoiceLines: [[5, 200, 10], [12, 300, 36]],
    checkout: { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    checkoutLines: [[5, 200, 10], [12, 300, 36]]
  },
  {
    name: '#1002 invoice applies SAVE10 before GST',
    order: {
      coupon: 'SAVE10',
      items: [{ name: 'Rice', sku: 'RICE', price: 100, qty: 5, hsn: '1006' }]
    },
    invoice: { subtotal: 500, discount: 50, tax: 22.5, cgst: 11.25, sgst: 11.25, total: 472.5 },
    invoiceLines: [[5, 500, 22.5]],
    checkout: { subtotal: 500, discount: 50, tax: 22.5, cgst: 11.25, sgst: 11.25, total: 472.5 },
    checkoutLines: [[5, 500, 22.5]]
  },
  {
    name: '#1004 invoice honors the SAVE10 cap on a 2240 subtotal',
    order: {
      coupon: 'SAVE10',
      items: [{ name: 'Tea', sku: 'TEA', price: 560, qty: 4, hsn: '0902' }]
    },
    invoice: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 },
    invoiceLines: [[18, 2240, 376.2]],
    checkout: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 },
    checkoutLines: [[18, 2240, 376.2]]
  },
  {
    name: '#1008 all-18% order with no coupon matches checkout',
    order: {
      coupon: '',
      items: [
        { name: 'Tea', sku: 'TEA', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
        { name: 'Coffee', sku: 'COFFEE', price: 300, qty: 1, hsn: '0901' }
      ]
    },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    invoiceLines: [[18, 200, 36], [18, 300, 54]],
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    checkoutLines: [[18, 200, 36], [18, 300, 54]]
  }
];

for (const scenario of cases) {
  test('CURRENT BEHAVIOUR: ' + scenario.name, () => {
    const { order } = scenario;
    const { rows, ...invoiceTotals } = invoice.computeInvoiceFigures(order);
    const { lines, taxable, ...checkoutTotals } = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(invoiceTotals, scenario.invoice);
    assert.deepStrictEqual(rows.map(row => [row.gstPercent, row.line, row.lineTax]), scenario.invoiceLines);
    assert.deepStrictEqual(checkoutTotals, scenario.checkout);
    assert.deepStrictEqual(lines.map(line => [line.gstPercent, line.gross, line.tax]), scenario.checkoutLines);
  });
}

test('invoice matches checkout for mixed HSN slabs with a capped SAVE10 coupon', () => {
  const items = [
    { name: 'Rice', price: 100, qty: 10, hsn: '1006' },
    { name: 'Ghee', price: 310, qty: 4, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const { rows, ...totals } = invoice.computeInvoiceFigures({ items, coupon });

  assert.deepStrictEqual(totals, {
    subtotal: 2240,
    discount: 150,
    tax: 185.49,
    cgst: 92.75,
    sgst: 92.74,
    total: 2275.49
  });
  assert.deepStrictEqual(
    rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax])
  );

  // Model a saved sale made under different tax and coupon rules.
  const billed = { subtotal: 2240, discount: 0, tax: 200.01, total: 2440.01 };
  const reprint = invoice.computeInvoiceFigures({ items, coupon, ...billed });
  assert.deepStrictEqual(
    [reprint.subtotal, reprint.discount, reprint.tax, reprint.cgst, reprint.sgst, reprint.total],
    [2240, 0, 200.01, 100.01, 100, 2440.01]
  );
});
