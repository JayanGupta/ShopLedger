const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// A missing gstRate models checkout lines that carry only the HSN code.
function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function figures(order) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  return { billed, printed };
}

function summary(result) {
  const { subtotal, discount, tax, cgst, sgst, total } = result;
  return { subtotal, discount, tax, cgst, sgst, total };
}

function lineTaxes(printed) {
  return printed.rows.map(row => [row.gstPercent, row.lineTax]);
}

test('#1001 uses the 5% and 12% HSN slabs', () => {
  const { billed, printed } = figures({
    id: 1001, coupon: '', items: [item('1006', 200, 2), item('0405', 200, 1)]
  });
  assert.equal(billed.total, 644);
  assert.deepEqual(lineTaxes(printed), [[5, 20], [12, 24]]);
  assert.deepEqual(summary(printed), {
    subtotal: 600, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 644
  });
});

test('#1002 applies SAVE10 before GST', () => {
  const { billed, printed } = figures({
    id: 1002, coupon: 'SAVE10', items: [item('1006', 200, 2, 5), item('0405', 200, 1, 12)]
  });
  assert.equal(billed.discount, 60);
  assert.equal(billed.tax, 39.6);
  assert.deepEqual(lineTaxes(printed), [[5, 18], [12, 21.6]]);
  assert.deepEqual(summary(printed), {
    subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6
  });
});

test('#1004 caps SAVE10 at 150 before 5% GST', () => {
  const { billed, printed } = figures({
    id: 1004, coupon: 'SAVE10', items: [item('1508', 1120, 2)]
  });
  assert.equal(billed.discount, 150);
  assert.equal(billed.total, 2194.5);
  assert.deepEqual(lineTaxes(printed), [[5, 104.5]]);
  assert.deepEqual(summary(printed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
});

test('#1008 matches checkout for 18% items without a coupon', () => {
  const { billed, printed } = figures({
    id: 1008, coupon: '', items: [item('0902', 100, 2), item('0901', 100, 1)]
  });
  assert.deepEqual(lineTaxes(printed), [[18, 36], [18, 18]]);
  assert.deepEqual(summary(printed), {
    subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354
  });
  assert.deepEqual(summary(printed), summary(billed));
});

test('invoice matches checkout on every line for mixed slabs and capped SAVE10', () => {
  const { billed, printed } = figures({
    id: 1010, coupon: 'SAVE10',
    items: [item('1508', 1120, 2), item('0405', 165, 1), item('0902', 99, 1)]
  });
  assert.equal(billed.discount, 150);
  assert.deepEqual(summary(printed), summary(billed));
  assert.deepEqual(lineTaxes(printed), billed.lines.map(line => [line.gstPercent, line.tax]));
  assert.deepEqual(printed.rows.map(row => row.line), billed.lines.map(line => line.gross));
});
