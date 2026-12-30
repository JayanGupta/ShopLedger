const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Stored POS lines have an HSN but no explicit GST override.
function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

const orders = {
  1001: { items: [item('Rice', '1006', 100, 2), item('Ghee', '0405', 300, 1)], coupon: '' },
  1002: { items: [item('Tea', '0902', 250, 4)], coupon: 'SAVE10' },
  1004: { items: [item('Coffee', '0901', 560, 4)], coupon: 'SAVE10' },
  1008: { items: [item('Tea', '0902', 100, 2), item('Coffee', '0901', 300, 1)], coupon: '' }
};

function check(id, billed, printed) {
  const order = orders[id];
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  function summary(result) {
    return [result.subtotal, result.discount, result.tax, result.cgst, result.sgst, result.total];
  }
  assert.deepEqual([...summary(checkout), checkout.lines.map(l => [l.gstPercent, l.tax])], billed);
  assert.deepEqual([...summary(figures), figures.rows.map(r => [r.gstPercent, r.lineTax])], printed);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  const expected = [500, 0, 46, 23, 23, 546, [[5, 10], [12, 36]]];
  check(1001, expected, expected);
});

test('#1002 SAVE10 reduces taxable value', () => {
  const expected = [1000, 100, 162, 81, 81, 1062, [[18, 162]]];
  check(1002, expected, expected);
});

test('#1004 SAVE10 caps the discount at 150', () => {
  const expected = [2240, 150, 376.2, 188.1, 188.1, 2466.2, [[18, 376.2]]];
  check(1004, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon matches checkout', () => {
  const expected = [500, 0, 90, 45, 45, 590, [[18, 36], [18, 54]]];
  check(1008, expected, expected);
});

test('Capped SAVE10 is allocated before GST across mixed HSN slabs', () => {
  const order = {
    items: [item('Rice', '1006', 560, 2), item('Ghee', '0405', 1120, 1)],
    coupon: 'SAVE10'
  };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
    [[5, 52.25], [12, 125.4]]);
});
