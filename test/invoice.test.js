const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { name: 'Item ' + hsn, hsn, price, qty, gstRate };
}

function check(order, expected, printed, rates) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const bill = invoice.computeInvoiceFigures(order);
  function figures(result) {
    return [result.subtotal, result.discount, result.tax, result.total];
  }
  assert.deepEqual(figures(billed), expected);
  assert.deepEqual(figures(bill), printed);
  assert.deepEqual(bill.rows.map(row => [row.gstPercent, row.lineTax]), rates);
}

test('#1001 applies 5% and 12% HSN slabs', () => {
  check({ items: [item('1006', 100, 2), item('0405', 300, 1)], coupon: '' },
    [500, 0, 46, 546], [500, 0, 46, 546], [[5, 10], [12, 36]]);
});

test('#1002 SAVE10 applies before GST', () => {
  check({ items: [item('0902', 250, 4, 18)], coupon: 'SAVE10' },
    [1000, 100, 162, 1062], [1000, 100, 162, 1062], [[18, 162]]);
});

test('#1004 SAVE10 respects the cap', () => {
  check({ items: [item('0901', 560, 4, 18)], coupon: 'SAVE10' },
    [2240, 150, 376.2, 2466.2], [2240, 150, 376.2, 2466.2], [[18, 376.2]]);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon', () => {
  check({ items: [item('0902', 140, 2), item('0901', 220, 1)], coupon: '' },
    [500, 0, 90, 590], [500, 0, 90, 590], [[18, 50.4], [18, 39.6]]);
});

test('Mixed slabs with capped SAVE10 match checkout down to each line', () => {
  const items = [item('1006', 400, 2), item('0405', 480, 3)];
  const coupon = 'SAVE10';
  const billed = pricing.computeTotals(items, coupon);
  const bill = invoice.computeInvoiceFigures({ items, coupon });
  assert.equal(bill.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(bill[key], billed[key], key);
  }
  assert.deepEqual(bill.rows.map(row => [row.gstPercent, row.lineTax]),
    billed.lines.map(line => [line.gstPercent, line.tax]));
});
