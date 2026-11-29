const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function calculate(items, coupon) {
  return {
    printed: invoice.computeInvoiceFigures({ items, coupon }),
    checkout: pricing.computeTotals(items, coupon)
  };
}

function figures({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceLines({ rows }) {
  return rows.map(({ hsn, gstPercent, line, lineTax }) => ({
    hsn, gstPercent, line, lineTax
  }));
}

test('CURRENT BEHAVIOUR: #1001 prints 5% and 12% GST by HSN', () => {
  // Checkout saves HSN without an explicit gstRate.
  const items = [
    { name: 'Rice', hsn: '1006', price: 100, qty: 2 },
    { name: 'Ghee', hsn: '0405', price: 100, qty: 3 }
  ];
  const { printed, checkout } = calculate(items, '');

  assert.deepEqual(figures(printed), {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assert.deepEqual(invoiceLines(printed), [
    { hsn: '1006', gstPercent: 5, line: 200, lineTax: 10 },
    { hsn: '0405', gstPercent: 12, line: 300, lineTax: 36 }
  ]);
  assert.deepEqual(figures(checkout), {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST on the invoice', () => {
  const items = [{ name: 'Tea', hsn: '0902', price: 300, qty: 2 }];
  const { printed, checkout } = calculate(items, 'SAVE10');

  assert.deepEqual(figures(printed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assert.deepEqual(invoiceLines(printed), [
    { hsn: '0902', gstPercent: 18, line: 600, lineTax: 97.2 }
  ]);
  assert.deepEqual(figures(checkout), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
});

test('CURRENT BEHAVIOUR: #1004 applies the SAVE10 cap on the invoice', () => {
  const items = [{ name: 'Rice', hsn: '1006', price: 560, qty: 4 }];
  const { printed, checkout } = calculate(items, 'SAVE10');

  assert.deepEqual(figures(printed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25,
    total: 2194.5
  });
  assert.deepEqual(invoiceLines(printed), [
    { hsn: '1006', gstPercent: 5, line: 2240, lineTax: 104.5 }
  ]);
  assert.deepEqual(figures(checkout), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', () => {
  const items = [
    { name: 'Tea', hsn: '0902', price: 250, qty: 2 },
    { name: 'Coffee', hsn: '0901', price: 150, qty: 1, gstRate: 18 }
  ];
  const { printed, checkout } = calculate(items, '');
  const expected = {
    subtotal: 650, discount: 0, tax: 117, cgst: 58.5, sgst: 58.5, total: 767
  };

  assert.deepEqual(figures(printed), expected);
  assert.deepEqual(invoiceLines(printed), [
    { hsn: '0902', gstPercent: 18, line: 500, lineTax: 90 },
    { hsn: '0901', gstPercent: 18, line: 150, lineTax: 27 }
  ]);
  assert.deepEqual(figures(checkout), expected);
});

test('invoice matches checkout with capped SAVE10 across GST slabs', () => {
  const items = [
    { name: 'Rice', hsn: '1006', price: 560, qty: 2 },
    { name: 'Ghee', hsn: '0405', price: 560, qty: 2 }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const { subtotal, discount, tax, total } = checkout;
  const printed = invoice.computeInvoiceFigures({
    items, coupon, subtotal, discount, tax, total
  });

  assert.equal(checkout.discount, 150);
  assert.deepEqual(figures(printed), figures(checkout));
  assert.deepEqual(invoiceLines(printed), [
    { hsn: '1006', gstPercent: 5, line: 1120, lineTax: 52.25 },
    { hsn: '0405', gstPercent: 12, line: 1120, lineTax: 125.4 }
  ]);

  const historicalOrder = {
    items, coupon: 'NO-LONGER-AVAILABLE', subtotal, discount, tax, total
  };
  assert.deepEqual(figures(invoice.computeInvoiceFigures(historicalOrder)), figures(checkout));
  assert.match(invoice.render(historicalOrder), /differs from recorded GST/);
});
