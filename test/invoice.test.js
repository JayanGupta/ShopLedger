const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function order(items, coupon) {
  return { items, coupon };
}

test('CURRENT BEHAVIOUR: #1001 invoice matches checkout for mixed 5% and 18% items', () => {
  const items = [
    line('Assam CTC Masala Chai 250g', 140, 2, '0902', 18),
    line('Unpolished Toor Dal 1kg', 165, 2, '0713', 5)
  ];
  const actual = invoice.computeInvoiceFigures(order(items, ''));
  const checkout = pricing.computeTotals(items, '');

  assert.deepStrictEqual(actual, {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: '-', hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { name: 'Unpolished Toor Dal 1kg', sku: '-', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  });
  assert.equal(actual.total, checkout.total);
  assert.equal(actual.tax, checkout.tax);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 discount is applied before tax', () => {
  const items = [
    line('Indrayani Basmati Rice 5kg', 640, 1, '1006', 5),
    line('Cold-Pressed Sunflower Oil 1L', 190, 2, '1512', 5)
  ];
  const actual = invoice.computeInvoiceFigures(order(items, 'SAVE10'));
  const checkout = pricing.computeTotals(items, 'SAVE10');

  assert.equal(actual.discount, 102);
  assert.equal(actual.tax, 45.9);
  assert.equal(actual.total, 963.9);
  assert.equal(checkout.discount, 102);
  assert.equal(checkout.tax, 45.9);
  assert.equal(checkout.total, 963.9);
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 applies the ₹150 cap before tax', () => {
  const items = [line('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5)];
  const actual = invoice.computeInvoiceFigures(order(items, 'SAVE10'));
  const checkout = pricing.computeTotals(items, 'SAVE10');

  assert.equal(actual.discount, 150);
  assert.equal(actual.tax, 104.5);
  assert.equal(actual.total, 2194.5);
  assert.equal(checkout.discount, 150);
  assert.equal(checkout.tax, 104.5);
  assert.equal(checkout.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for all-18% items without a coupon', () => {
  const items = [
    line('Assam CTC Masala Chai 250g', 140, 1, '0902', 18),
    line('Kokum Sherbet Concentrate 750ml', 180, 2, '2106', 18)
  ];
  const actual = invoice.computeInvoiceFigures(order(items, ''));
  const checkout = pricing.computeTotals(items, '');

  assert.equal(actual.subtotal, 500);
  assert.equal(actual.discount, 0);
  assert.equal(actual.tax, 90);
  assert.equal(actual.total, 590);
  assert.equal(actual.total, checkout.total);
  assert.equal(actual.tax, checkout.tax);
});

test('invoice uses checkout totals and HSN GST after a capped coupon discount', () => {
  const items = [line('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5)];
  const actual = invoice.computeInvoiceFigures(order(items, 'SAVE10'));
  const checkout = pricing.computeTotals(items, 'SAVE10');

  assert.equal(actual.subtotal, checkout.subtotal);
  assert.equal(actual.discount, checkout.discount);
  assert.equal(actual.tax, checkout.tax);
  assert.equal(actual.total, checkout.total);
  assert.equal(actual.rows[0].gstPercent, checkout.lines[0].gstPercent);
  assert.equal(actual.rows[0].lineTax, checkout.lines[0].tax);
});
