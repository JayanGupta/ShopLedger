var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('Invoice matches checkout for mixed slabs after capped SAVE10', () => {
  var order = { items: [item('1006', 560, 2), item('0405', 1120, 1)], coupon: 'SAVE10' };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.discount, 150);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], checkout[key], key);
  }
  assert.deepEqual(printed.rows.map(r => [r.line, r.gstPercent, r.lineTax]),
    checkout.lines.map(line => [line.gross, line.gstPercent, line.tax]));
});

function item(hsn, price, qty, gstRate) {
  return { name: 'Item ' + hsn, hsn, price, qty, gstRate };
}

function check(order, expected, rows, billed) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  function figures(result) {
    return [result.subtotal, result.discount, result.tax, result.cgst, result.sgst, result.total];
  }
  assert.deepEqual(figures(checkout), billed);
  assert.deepEqual(figures(printed), expected);
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]), rows);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  check({ items: [item('1006', 100, 2), item('0405', 300, 1)], coupon: '' },
    [500, 0, 46, 23, 23, 546], [[5, 10], [12, 36]], [500, 0, 46, 23, 23, 546]);
});

test('#1002 SAVE10 reduces taxable value before GST', () => {
  check({ items: [item('0902', 500, 2, 18)], coupon: 'SAVE10' },
    [1000, 100, 162, 81, 81, 1062], [[18, 162]], [1000, 100, 162, 81, 81, 1062]);
});

test('#1004 SAVE10 stops at its cap', () => {
  check({ items: [item('1006', 560, 4)], coupon: 'SAVE10' },
    [2240, 150, 104.5, 52.25, 52.25, 2194.5], [[5, 104.5]],
    [2240, 150, 104.5, 52.25, 52.25, 2194.5]);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon', () => {
  check({ items: [item('0901', 100, 2), item('0902', 300, 1)], coupon: '' },
    [500, 0, 90, 45, 45, 590], [[18, 36], [18, 54]], [500, 0, 90, 45, 45, 590]);
});
