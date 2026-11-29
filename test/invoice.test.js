const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

test('invoice matches checkout for mixed HSN slabs with a capped coupon', () => {
  const order = { coupon: 'SAVE10', items: [
    { name: 'Rice', price: 600, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 800, qty: 1, hsn: '0405' }
  ] };
  // The ₹150 cap allocates ₹90 to rice and ₹60 to ghee before GST.
  const expected = { subtotal: 2000, discount: 150, tax: 144.3, cgst: 72.15, sgst: 72.15, total: 1994.3 };
  checkOrder(order, expected, expected,
    [{ gstPercent: 5, lineTax: 55.5 }, { gstPercent: 12, lineTax: 88.8 }]);
});

function checkOrder(order, expectedInvoice, expectedBill, expectedRows) {
  const printed = invoice.computeInvoiceFigures(order);
  const billed = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(amounts(printed), expectedInvoice, 'invoice amounts');
  assert.deepEqual(amounts(billed), expectedBill, 'checkout amounts');
  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
    expectedRows, 'invoice GST by line');
}

test('#1001 applies the GST slab for each HSN', () => {
  const order = { id: 1001, coupon: '', items: [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
  ] };
  const expected = { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 };
  checkOrder(order, expected, expected,
    [{ gstPercent: 5, lineTax: 10 }, { gstPercent: 12, lineTax: 36 }]);
});

test('#1002 applies SAVE10 before GST', () => {
  // An explicit rate isolates the coupon calculation from HSN fallback.
  const order = { id: 1002, coupon: 'SAVE10', items: [
    { name: 'Ghee', price: 300, qty: 2, hsn: '0405', gstRate: 12 }
  ] };
  const expected = { subtotal: 600, discount: 60, tax: 64.8, cgst: 32.4, sgst: 32.4, total: 604.8 };
  checkOrder(order, expected, expected, [{ gstPercent: 12, lineTax: 64.8 }]);
});

test('#1004 caps SAVE10 at ₹150 before GST', () => {
  const order = { id: 1004, coupon: 'SAVE10', items: [
    { name: 'Tea', price: 140, qty: 16, hsn: '0902' }
  ] };
  const expected = { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 };
  checkOrder(order, expected, expected, [{ gstPercent: 18, lineTax: 376.2 }]);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', () => {
  const order = { id: 1008, coupon: '', items: [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902' },
    { name: 'Coffee', price: 100, qty: 1, hsn: '0901' }
  ] };
  const expected = { subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354 };
  checkOrder(order, expected, expected,
    [{ gstPercent: 18, lineTax: 36 }, { gstPercent: 18, lineTax: 18 }]);
});
