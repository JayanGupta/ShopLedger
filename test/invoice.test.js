const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Order snapshots have price, qty, and HSN; checkout does not store gstRate.
function item(name, price, qty, hsn) {
  return { name, price, qty, hsn, gstRate: undefined };
}

function figures(items, coupon = '') {
  const order = { items, coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(items, coupon)
  };
}

test('invoice matches checkout HSN tax and capped pre-tax coupon discount', () => {
  const items = [
    item('5% rice', 640, 1, '1006'),
    item('12% dairy', 450, 1, '0405'),
    item('5% bulk oil', 1120, 2, '1508')
  ];
  const result = figures(items, 'SAVE10');

  assert.equal(result.checkout.discount, 150);
  assert.deepEqual(result.invoice.rows.map(row => row.gstPercent), [5, 12, 5]);
  assert.deepEqual(result.invoice.rows.map(row => row.lineTax),
    result.checkout.lines.map(line => line.tax));
  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount,
      tax: result.invoice.tax, cgst: result.invoice.cgst,
      sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount,
      tax: result.checkout.tax, cgst: result.checkout.cgst,
      sgst: result.checkout.sgst, total: result.checkout.total }
  );
});

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% HSN lines retain their slabs', () => {
  const items = [
    item('5% staple', 90, 1, '1006'),
    item('12% dairy', 520, 1, '0405')
  ];
  const result = figures(items);

  assert.equal(result.checkout.subtotal, 610);
  assert.equal(result.checkout.tax, 66.9);
  assert.equal(result.checkout.total, 676.9);
  assert.deepEqual(result.invoice.rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(result.invoice.rows.map(row => row.lineTax), [4.5, 62.4]);
  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount,
      tax: result.invoice.tax, cgst: result.invoice.cgst,
      sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
  );
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 reduces taxable value before HSN tax', () => {
  const items = [
    item('5% rice', 640, 1, '1006'),
    item('5% oil', 190, 2, '1512')
  ];
  const result = figures(items, 'SAVE10');

  assert.equal(result.checkout.subtotal, 1020);
  assert.equal(result.checkout.discount, 102);
  assert.equal(result.checkout.tax, 45.9);
  assert.equal(result.checkout.total, 963.9);
  assert.deepEqual(result.invoice.rows.map(row => row.gstPercent), [5, 5]);
  assert.deepEqual(result.invoice.rows.map(row => row.lineTax), [28.8, 17.1]);
  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount,
      tax: result.invoice.tax, cgst: result.invoice.cgst,
      sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 1020, discount: 102, tax: 45.9,
      cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 invoice applies the ₹150 discount cap', () => {
  const items = [item('5% bulk oil', 1120, 2, '1508')];
  const result = figures(items, 'SAVE10');

  assert.equal(result.checkout.subtotal, 2240);
  assert.equal(result.checkout.discount, 150);
  assert.equal(result.checkout.tax, 104.5);
  assert.equal(result.checkout.total, 2194.5);
  assert.equal(result.invoice.rows[0].gstPercent, 5);
  assert.equal(result.invoice.rows[0].lineTax, 104.5);
  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount,
      tax: result.invoice.tax, cgst: result.invoice.cgst,
      sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 2240, discount: 150, tax: 104.5,
      cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout', () => {
  const items = [item('18% tea', 250, 2, '0902')];
  const result = figures(items);

  assert.equal(result.checkout.subtotal, 500);
  assert.equal(result.checkout.discount, 0);
  assert.equal(result.checkout.tax, 90);
  assert.equal(result.checkout.total, 590);
  assert.equal(result.invoice.rows[0].gstPercent, 18);
  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount,
      tax: result.invoice.tax, cgst: result.invoice.cgst,
      sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
});
