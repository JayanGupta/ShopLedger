const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// HSN-only lines mirror checkout. The 18% control also covers an explicit rate.
const mixed = {
  id: 1001, coupon: '',
  items: [
    { name: 'Dal', price: 165, qty: 2, hsn: '0713' },
    { name: 'Butter', price: 280, qty: 1, hsn: '0405' }
  ]
};
const discounted = {
  id: 1002, coupon: 'SAVE10',
  items: [
    { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
    { name: 'Oil', price: 190, qty: 2, hsn: '1512' }
  ]
};
const capped = {
  id: 1004, coupon: 'SAVE10',
  items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }]
};
const standard = {
  id: 1008, coupon: '',
  items: [
    { name: 'Tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
    { name: 'Sherbet', price: 180, qty: 2, hsn: '2106' }
  ]
};

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function checkOrder(order, expected, lineTaxes, billedTotal) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.total, billedTotal);
  assert.deepEqual(totals(printed), expected);
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), lineTaxes);
}

test('#1001 applies 5% and 12% by HSN', () => {
  checkOrder(mixed, {
    subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1
  }, [[5, 16.5], [12, 33.6]], 660.1);
});

test('#1002 applies SAVE10 before GST', () => {
  checkOrder(discounted, {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  }, [[5, 28.8], [5, 17.1]], 963.9);
});

test('#1004 caps SAVE10 at 150 before GST', () => {
  checkOrder(capped, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  }, [[5, 104.5]], 2194.5);
});

test('#1008 matches checkout at 18% without a coupon', () => {
  checkOrder(standard, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  }, [[18, 25.2], [18, 64.8]], 590);
});

test('capped SAVE10 reduces each HSN tax base before GST', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 450, qty: 2, hsn: '0405' },
      { name: 'Tea', price: 140, qty: 1, hsn: '0902' }
    ]
  };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(totals(billed), {
    subtotal: 2320, discount: 150, tax: 184.45, cgst: 92.23, sgst: 92.22, total: 2354.45
  });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(
    printed.rows.map(row => [row.hsn, row.gstPercent, row.line, row.lineTax]),
    billed.lines.map(line => [line.hsn, line.gstPercent, line.gross, line.tax])
  );
});
