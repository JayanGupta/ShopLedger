const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Null GST rates model saved lines that rely on their HSN slab at checkout.
const orders = {
  1001: {
    coupon: '',
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: null },
      { name: 'Ghee', price: 250, qty: 1, hsn: '0405', gstRate: null }
    ]
  },
  1002: {
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: 18 }]
  },
  1004: {
    coupon: 'SAVE10',
    items: [{ name: 'Bulk rice', price: 1120, qty: 2, hsn: '1006', gstRate: null }]
  },
  1008: {
    coupon: '',
    items: [
      { name: 'Tea', price: 100, qty: 3, hsn: '0902', gstRate: 18 },
      { name: 'Coffee', price: 50, qty: 2, hsn: '0901', gstRate: null }
    ]
  }
};

function figuresFor(order) {
  return {
    printed: invoice.computeInvoiceFigures(order),
    billed: pricing.computeTotals(order.items, order.coupon)
  };
}

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function printedLines(printed) {
  return printed.rows.map(row => [row.hsn, row.line, row.gstPercent, row.lineTax]);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  const { printed, billed } = figuresFor(orders[1001]);
  assert.deepEqual(billed.lines.map(line => line.gstPercent), [5, 12]);
  assert.equal(billed.tax, 40);
  assert.deepEqual(printedLines(printed), [['1006', 200, 5, 10], ['0405', 250, 12, 30]]);
  assert.deepEqual(amounts(printed), {
    subtotal: 450, discount: 0, tax: 40, cgst: 20, sgst: 20, total: 490
  });
});

test('#1002 takes SAVE10 before GST', () => {
  const { printed, billed } = figuresFor(orders[1002]);
  assert.equal(billed.discount, 60);
  assert.equal(billed.tax, 97.2);
  assert.equal(printed.total, billed.total);
  assert.deepEqual(printedLines(printed), [['0902', 600, 18, 97.2]]);
  assert.deepEqual(amounts(printed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
});

test('#1004 caps SAVE10 at ₹150 before 5% GST', () => {
  const { printed, billed } = figuresFor(orders[1004]);
  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 104.5);
  assert.deepEqual(printedLines(printed), [['1006', 2240, 5, 104.5]]);
  assert.deepEqual(amounts(printed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
});

test('#1008 matches checkout at 18% without a coupon', () => {
  const { printed, billed } = figuresFor(orders[1008]);
  assert.deepEqual(printedLines(printed), [['0902', 300, 18, 54], ['0901', 100, 18, 18]]);
  assert.deepEqual(amounts(printed), {
    subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472
  });
  assert.deepEqual(amounts(printed), amounts(billed));
});

test('SAVE10 is capped and shared across HSN slabs before GST', () => {
  const { printed, billed } = figuresFor({
    coupon: 'SAVE10',
    items: [
      { name: 'Bulk rice', price: 600, qty: 2, hsn: '1006', gstRate: null },
      { name: 'Ghee', price: 1040, qty: 1, hsn: '0405', gstRate: null }
    ]
  });
  assert.deepEqual(amounts(billed), {
    subtotal: 2240, discount: 150, tax: 172.42, cgst: 86.21, sgst: 86.21, total: 2262.42
  });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(printedLines(printed), [
    ['1006', 1200, 5, 55.98], ['0405', 1040, 12, 116.44]
  ]);
});
