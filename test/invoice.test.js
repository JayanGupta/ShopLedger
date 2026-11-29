const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceLines({ rows }) {
  return rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }));
}

test('CURRENT BEHAVIOUR: #1001 uses the checkout HSN slabs without gstRate', () => {
  // Order placement stores HSN codes and omits gstRate.
  const items = [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
  ];
  const coupon = '';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const billed = pricing.computeTotals(items, coupon);

  assert.deepEqual(totals(printed), {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 5, line: 200, lineTax: 10 },
    { gstPercent: 12, line: 300, lineTax: 36 }
  ]);
  assert.deepEqual(totals(billed), {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assert.deepEqual(billed.lines.map(line => line.gstPercent), [5, 12]);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before calculating GST', () => {
  const items = [{ name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: 18 }];
  const coupon = 'SAVE10';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const billed = pricing.computeTotals(items, coupon);

  assert.deepEqual(totals(printed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assert.deepEqual(invoiceLines(printed), [{ gstPercent: 18, line: 600, lineTax: 97.2 }]);
  assert.deepEqual(totals(billed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
});

test('CURRENT BEHAVIOUR: #1004 applies the SAVE10 discount cap on the invoice', () => {
  const items = [{ name: 'Coffee', price: 560, qty: 4, hsn: '0901', gstRate: 18 }];
  const coupon = 'SAVE10';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const billed = pricing.computeTotals(items, coupon);

  assert.deepEqual(totals(printed), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2
  });
  assert.deepEqual(invoiceLines(printed), [{ gstPercent: 18, line: 2240, lineTax: 376.2 }]);
  assert.deepEqual(totals(billed), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', () => {
  const items = [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902' },
    { name: 'Coffee', price: 300, qty: 1, hsn: '0901', gstRate: 18 }
  ];
  const coupon = '';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const billed = pricing.computeTotals(items, coupon);

  assert.deepEqual(totals(printed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 18, line: 200, lineTax: 36 },
    { gstPercent: 18, line: 300, lineTax: 54 }
  ]);
  assert.deepEqual(totals(billed), totals(printed));
});

test('invoice matches checkout for mixed HSN slabs and a capped coupon', () => {
  const items = [
    { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const billed = pricing.computeTotals(items, coupon);

  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(totals(printed), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 5, line: 1120, lineTax: 52.25 },
    { gstPercent: 12, line: 1120, lineTax: 125.4 }
  ]);
});
