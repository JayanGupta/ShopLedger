const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const config = require('../config');

function calculate(order) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures({
    ...order,
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  });
  return { printed, checkout };
}

function invoiceAmounts({ subtotal, discount, tax, cgst, sgst, total, rows }) {
  return {
    subtotal, discount, tax, cgst, sgst, total,
    lines: rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax }))
  };
}

test('#1001 uses the checkout HSN slabs of 5% and 12%', () => {
  const { printed, checkout } = calculate({
    id: 1001,
    coupon: '',
    // Saved lines can carry an HSN without an explicit gstRate.
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 100, qty: 1, hsn: '0405' }
    ]
  });

  assert.deepEqual(invoiceAmounts(printed), {
    subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322,
    lines: [{ gstPercent: 5, lineTax: 10 }, { gstPercent: 12, lineTax: 12 }]
  });
  assert.deepEqual(checkout.lines.map(line => line.gstPercent), [5, 12]);
  assert.equal(checkout.tax, 22);
  assert.equal(checkout.total, 322);
});

test('#1002 applies SAVE10 before GST and matches checkout', () => {
  const { printed, checkout } = calculate({
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: 18 }]
  });

  assert.deepEqual(invoiceAmounts(printed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2,
    lines: [{ gstPercent: 18, lineTax: 97.2 }]
  });
  assert.equal(checkout.discount, 60);
  assert.equal(checkout.tax, 97.2);
  assert.equal(checkout.total, printed.total);
});

test('#1004 applies the SAVE10 cap on a ₹2,240 subtotal', () => {
  const { printed, checkout } = calculate({
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Coffee', price: 560, qty: 4, hsn: '0901', gstRate: 18 }]
  });

  assert.deepEqual(invoiceAmounts(printed), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1,
    total: 2466.2, lines: [{ gstPercent: 18, lineTax: 376.2 }]
  });
  assert.equal(checkout.discount, 150);
  assert.equal(checkout.tax, 376.2);
  assert.equal(checkout.total, 2466.2);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', () => {
  const { printed, checkout } = calculate({
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 150, qty: 2, hsn: '0902' },
      { name: 'Coffee', price: 200, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  });

  assert.deepEqual(invoiceAmounts(printed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    lines: [{ gstPercent: 18, lineTax: 54 }, { gstPercent: 18, lineTax: 36 }]
  });
  assert.equal(printed.tax, checkout.tax);
  assert.equal(printed.total, checkout.total);
});

test('invoice matches checkout GST slabs and the capped coupon on a mixed cart', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
    ]
  };
  const { printed, checkout } = calculate(order);
  const expected = {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    lines: checkout.lines.map(({ gstPercent, tax }) => ({ gstPercent, lineTax: tax }))
  };

  assert.deepEqual(invoiceAmounts(printed), expected);

  const previousActive = config.coupons.SAVE10.active;
  try {
    config.coupons.SAVE10.active = false;
    const reprint = invoice.computeInvoiceFigures({ ...order, ...checkout });
    assert.deepEqual(invoiceAmounts(reprint), expected);
  } finally {
    config.coupons.SAVE10.active = previousActive;
  }
});
