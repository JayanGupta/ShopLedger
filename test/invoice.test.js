const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function checkOrder(order, expectedCheckout, expectedInvoice, expectedLines) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.total, expectedCheckout);
  assert.deepEqual(
    [printed.subtotal, printed.discount, printed.tax, printed.cgst, printed.sgst, printed.total],
    expectedInvoice
  );
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), expectedLines);
}

test('#1001 prints 5% and 12% HSN slabs without a coupon', () => {
  const items = [
    { name: 'Rice', price: 165, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 280, qty: 1, hsn: '0405' }
  ];
  checkOrder({ items, coupon: '' }, 660.1,
    [610, 0, 50.1, 25.05, 25.05, 660.1], [[5, 16.5], [12, 33.6]]);
});

test('#1002 applies SAVE10 before GST', () => {
  const items = [{ name: 'Rice', price: 510, qty: 2, hsn: '1006' }];
  checkOrder({ items, coupon: 'SAVE10' }, 963.9,
    [1020, 102, 45.9, 22.95, 22.95, 963.9], [[5, 45.9]]);
});

test('#1004 caps SAVE10 at 150 before GST', () => {
  const items = [{ name: 'Oil', price: 1120, qty: 2, hsn: '1508' }];
  checkOrder({ items, coupon: 'SAVE10' }, 2194.5,
    [2240, 150, 104.5, 52.25, 52.25, 2194.5], [[5, 104.5]]);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', () => {
  const items = [
    { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 200, qty: 1, hsn: '0901' }
  ];
  checkOrder({ items, coupon: '' }, 590,
    [500, 0, 90, 45, 45, 590], [[18, 54], [18, 36]]);
});

test('invoice matches checkout on mixed slabs after capped SAVE10', () => {
  const items = [
    { name: 'Rice', price: 500, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 1000, qty: 1, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const { rows, ...amounts } = printed;
  const { subtotal, discount, tax, cgst, sgst, total } = checkout;
  assert.deepEqual(amounts, { subtotal, discount, tax, cgst, sgst, total });
  assert.equal(discount, 150);
  assert.deepEqual(rows.map(row => [row.gstPercent, row.lineTax]), [[5, 46.25], [12, 111]]);
});
