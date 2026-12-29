const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved checkout items normally have HSN but no explicit rate.
function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

function figures(order) {
  const bill = pricing.computeTotals(order.items, order.coupon);
  const print = invoice.computeInvoiceFigures(order);
  return { bill, print };
}

test('#1001 applies 5% and 12% HSN slabs', () => {
  const { bill, print } = figures({
    items: [item('Rice', '1006', 45, 2), item('Ghee', '0405', 520, 1)],
    coupon: ''
  });
  assert.equal(bill.total, 676.90);
  assert.deepEqual(print.rows.map(row => row.gstPercent), [5, 12]);
  assert.equal(print.tax, 66.90);
  assert.equal(print.total, 676.90);
});

test('#1002 SAVE10 discounts the subtotal before GST', () => {
  const { bill, print } = figures({
    items: [item('Rice', '1006', 510, 2)], coupon: 'SAVE10'
  });
  assert.equal(bill.total, 963.90);
  assert.equal(print.discount, 102);
  assert.equal(print.tax, 45.90);
  assert.equal(print.total, 963.90);
});

test('#1004 SAVE10 respects the ₹150 cap', () => {
  const { bill, print } = figures({
    items: [item('Rice', '1006', 560, 4)], coupon: 'SAVE10'
  });
  assert.equal(bill.discount, 150);
  assert.equal(bill.total, 2194.50);
  assert.equal(print.subtotal, 2240);
  assert.equal(print.discount, 150);
  assert.equal(print.tax, 104.50);
  assert.equal(print.total, 2194.50);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon matches checkout', () => {
  const { bill, print } = figures({
    items: [item('Tea', '0902', 150, 2, 18), item('Coffee', '0901', 200, 1)],
    coupon: ''
  });
  assert.equal(print.discount, 0);
  assert.equal(print.tax, 90);
  assert.equal(print.total, 590);
  assert.equal(print.total, bill.total);
});

test('Invoice matches checkout for mixed HSN slabs with capped SAVE10', () => {
  const { bill, print } = figures({
    items: [item('Rice', '1006', 415, 4), item('Ghee', '0405', 580, 1)],
    coupon: 'SAVE10'
  });
  assert.equal(bill.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(print[key], bill[key], key);
  }
  assert.deepEqual(
    print.rows.map(row => [row.gstPercent, row.line, row.lineTax]),
    bill.lines.map(line => [line.gstPercent, line.gross, line.tax])
  );
});
