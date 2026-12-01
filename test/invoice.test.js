const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compareFigures(id, items, coupon) {
  const checkout = pricing.computeTotals(items, coupon);
  const order = {
    id,
    items,
    coupon,
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  };
  const { rows, ...figures } = invoice.computeInvoiceFigures(order);

  return {
    figures,
    invoiceLineGst: rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]),
    checkoutLineGst: checkout.lines.map(({ gstPercent, tax }) => [gstPercent, tax]),
    checkout
  };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 12% HSN slabs without saved rates', () => {
  // New order snapshots carry HSN, but omit gstRate.
  const items = [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
  ];
  const result = compareFigures(1001, items, '');

  assert.deepEqual(result.figures, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assert.deepEqual(result.invoiceLineGst, [[5, 10], [12, 36]]);
  assert.deepEqual(result.checkoutLineGst, [[5, 10], [12, 36]]);
  assert.equal(result.checkout.tax, 46);
  assert.equal(result.checkout.total, 546);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  const items = [{ name: 'Tea', price: 400, qty: 2, hsn: '0902' }];
  const result = compareFigures(1002, items, 'SAVE10');

  assert.deepEqual(result.figures, {
    subtotal: 800, discount: 80, tax: 129.60, cgst: 64.80, sgst: 64.80, total: 849.60
  });
  assert.deepEqual(result.invoiceLineGst, [[18, 129.60]]);
  assert.deepEqual(result.checkoutLineGst, [[18, 129.60]]);
  assert.equal(result.checkout.discount, 80);
  assert.equal(result.checkout.tax, 129.60);
  assert.equal(result.checkout.total, 849.60);
});

test('CURRENT BEHAVIOUR: #1004 invoice applies the SAVE10 cap on a ₹2,240 subtotal', () => {
  const items = [{ name: 'Coffee', price: 560, qty: 4, hsn: '0901' }];
  const result = compareFigures(1004, items, 'SAVE10');

  assert.deepEqual(result.figures, {
    subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20
  });
  assert.deepEqual(result.invoiceLineGst, [[18, 376.20]]);
  assert.deepEqual(result.checkoutLineGst, [[18, 376.20]]);
  assert.equal(result.checkout.discount, 150);
  assert.equal(result.checkout.tax, 376.20);
  assert.equal(result.checkout.total, 2466.20);
});

test('CURRENT BEHAVIOUR: #1008 invoice and checkout agree for 18% items without a coupon', () => {
  const items = [
    { name: 'Tea', price: 100, qty: 1, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 100, qty: 2, hsn: '0901' }
  ];
  const result = compareFigures(1008, items, '');

  assert.deepEqual(result.figures, {
    subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354
  });
  assert.deepEqual(result.invoiceLineGst, [[18, 18], [18, 36]]);
  assert.deepEqual(result.checkoutLineGst, [[18, 18], [18, 36]]);
  assert.equal(result.checkout.discount, 0);
  assert.equal(result.checkout.tax, 54);
  assert.equal(result.checkout.total, 354);
});

test('invoice matches checkout GST by HSN and applies capped SAVE10 before tax', () => {
  const items = [
    { name: 'Rice', sku: 'RICE', price: 500, qty: 2, hsn: '1006' },
    { name: 'Ghee', sku: 'GHEE', price: 620, qty: 2, hsn: '0405' }
  ];
  const { figures, invoiceLineGst, checkoutLineGst, checkout } =
    compareFigures(1004, items, 'SAVE10');

  assert.equal(checkout.discount, 150);
  assert.deepEqual(figures, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total
  });
  assert.deepEqual(invoiceLineGst, checkoutLineGst);
});
