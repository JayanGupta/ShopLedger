const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved order lines rely on HSN when gstRate is absent.
function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

function check(order, billed, expected) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual([checkout.discount, checkout.tax, checkout.total], billed);
  assert.deepEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lines: figures.rows.map(row => [row.gstPercent, row.lineTax])
  }, expected);
}

test('#1001 uses 5% and 12% HSN slabs', () => {
  check({
    id: 1001, coupon: '',
    items: [item('Rice', '1006', 100, 2), item('Ghee', '0405', 300, 1)]
  }, [0, 46, 546], {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546,
    lines: [[5, 10], [12, 36]]
  });
});

test('#1002 applies SAVE10 before GST', () => {
  check({
    id: 1002, coupon: 'SAVE10', items: [item('Tea', '0902', 250, 4, 18)]
  }, [100, 162, 1062], {
    subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062,
    lines: [[18, 162]]
  });
});

test('#1004 caps SAVE10 at 150', () => {
  check({
    id: 1004, coupon: 'SAVE10', items: [item('Rice', '1006', 112, 20)]
  }, [150, 104.5, 2194.5], {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    lines: [[5, 104.5]]
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', () => {
  check({
    id: 1008, coupon: '',
    items: [item('Tea', '0902', 100, 2), item('Coffee', '0901', 150, 2)]
  }, [0, 90, 590], {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    lines: [[18, 36], [18, 54]]
  });
});

test('Invoice matches checkout for mixed slabs and capped SAVE10', () => {
  const order = {
    coupon: 'SAVE10',
    items: [item('Rice', '1006', 112, 10), item('Ghee', '0405', 560, 2)]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], checkout[key], key);
  }
  assert.deepEqual(
    figures.rows.map(row => [row.gstPercent, row.line, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.gross, line.tax])
  );
});
