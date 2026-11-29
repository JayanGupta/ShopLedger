const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compare(order) {
  return {
    printed: invoice.computeInvoiceFigures(order),
    billed: pricing.computeTotals(order.items, order.coupon)
  };
}

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

test('#1001 prints each HSN slab', () => {
  // Saved lines can carry an HSN without an explicit gstRate.
  const { printed, billed } = compare({ id: 1001, coupon: '', items: [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
    { name: 'Butter', price: 50, qty: 2, hsn: '0405' }
  ] });
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 10], [12, 12]]);
  assert.deepEqual(billed.lines.map(line => [line.gstPercent, line.tax]), [[5, 10], [12, 12]]);
  assert.deepEqual(amounts(printed), { subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322 });
  assert.equal(billed.total, 322);
});

test('#1002 applies SAVE10 before GST', () => {
  // An explicit rate isolates coupon timing from the HSN fallback.
  const { printed, billed } = compare({ id: 1002, coupon: 'SAVE10', items: [
    { name: 'Rice', price: 500, qty: 2, hsn: '1006', gstRate: 5 }
  ] });
  assert.deepEqual(amounts(printed), { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945 });
  assert.deepEqual(amounts(billed), { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945 });
});

test('#1004 respects the SAVE10 cap', () => {
  const { printed, billed } = compare({ id: 1004, coupon: 'SAVE10', items: [
    { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }
  ] });
  assert.deepEqual(amounts(printed), { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 });
  assert.deepEqual(amounts(billed), { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 });
});

test('#1008 agrees on 18% items without a coupon', () => {
  const { printed, billed } = compare({ id: 1008, coupon: '', items: [
    { name: 'Tea', price: 140, qty: 2, hsn: '0902' },
    { name: 'Syrup', price: 120, qty: 1, hsn: '2106' }
  ] });
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[18, 50.4], [18, 21.6]]);
  assert.deepEqual(amounts(printed), { subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472 });
  assert.deepEqual(amounts(printed), amounts(billed));
});

test('mixed HSN lines share a capped discount before GST', () => {
  const { printed, billed } = compare({ coupon: 'SAVE10', items: [
    { name: 'Rice', price: 500, qty: 2, hsn: '1006' },
    { name: 'Butter', price: 250, qty: 4, hsn: '0405' }
  ] });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 46.25], [12, 111]]);
  assert.equal(printed.total, 2007.25);
});
