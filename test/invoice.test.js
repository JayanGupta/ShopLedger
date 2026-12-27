const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, sku: name, price, qty, hsn, gstRate };
}

const mixed = [item('Rice', 200, 2, '1006'), item('Ghee', 600, 1, '0405')];
const bulk = [item('Rice', 640, 2, '1006'), item('Ghee', 480, 2, '0405')];
const drinks = [item('Tea', 140, 2, '0902'), item('Coffee', 220, 1, '0901', 18)];

function check(items, coupon, expected, checkoutTotal) {
  const bill = pricing.computeTotals(items, coupon);
  const print = invoice.computeInvoiceFigures({ items, coupon });
  assert.equal(bill.total, checkoutTotal);
  assert.deepEqual({
    subtotal: print.subtotal, discount: print.discount, tax: print.tax,
    cgst: print.cgst, sgst: print.sgst, total: print.total,
    lines: print.rows.map(row => [row.gstPercent, row.lineTax])
  }, expected);
}

test('#1001 mixed HSN uses 5% and 12%', () => {
  check(mixed, '', {
    subtotal: 1000, discount: 0, tax: 92, cgst: 46, sgst: 46,
    total: 1092, lines: [[5, 20], [12, 72]]
  }, 1092);
});

test('#1002 SAVE10 reduces taxable amounts', () => {
  check(mixed, 'SAVE10', {
    subtotal: 1000, discount: 100, tax: 82.8, cgst: 41.4, sgst: 41.4,
    total: 982.8, lines: [[5, 18], [12, 64.8]]
  }, 982.8);
});

test('#1004 SAVE10 caps at ₹150', () => {
  check(bulk, 'SAVE10', {
    subtotal: 2240, discount: 150, tax: 167.2, cgst: 83.6, sgst: 83.6,
    total: 2257.2, lines: [[5, 59.71], [12, 107.49]]
  }, 2257.2);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon', () => {
  check(drinks, '', {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45,
    total: 590, lines: [[18, 50.4], [18, 39.6]]
  }, 590);
});

test('Capped SAVE10 matches checkout on each mixed-slab line and the GST split', () => {
  const bill = pricing.computeTotals(bulk, 'SAVE10');
  const print = invoice.computeInvoiceFigures({ items: bulk, coupon: 'SAVE10' });
  assert.equal(bill.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(print[key], bill[key], key);
  }
  assert.deepEqual(print.rows.map(row => [row.line, row.gstPercent, row.lineTax]),
    bill.lines.map(line => [line.gross, line.gstPercent, line.tax]));
});
