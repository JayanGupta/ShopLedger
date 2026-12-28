const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const coupons = require('../lib/coupons');
const orders = require('./fixtures/orders.json');

function checkInvoice(order) {
  const expected = pricing.computeTotals(order.items, order.coupon);
  const actual = invoice.computeInvoiceFigures(order);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(actual[field], expected[field], field);
  }
  assert.equal(actual.rows.length, expected.lines.length);
  actual.rows.forEach((row, index) => {
    const line = expected.lines[index];
    assert.equal(row.gstPercent, line.gstPercent, 'GST rate');
    assert.equal(row.lineTax, line.tax, 'line GST');
  });
}

for (const order of orders) {
  test('saved order #' + order.id + ' matches checkout and recorded totals', () => {
    const calculated = pricing.computeTotals(order.items, order.coupon);
    for (const field of ['subtotal', 'discount', 'tax', 'total']) {
      assert.equal(calculated[field], order[field], 'recorded ' + field);
    }
    checkInvoice(order);
  });
}

const cases = [
  ['5% HSN', [{price: 100, qty: 1, hsn: '1006'}], ''],
  ['12% HSN', [{price: 100, qty: 1, hsn: '0405'}], ''],
  ['18% HSN', [{price: 100, qty: 1, hsn: '0902'}], ''],
  ['explicit zero GST', [{price: 100, qty: 1, hsn: '1006', gstRate: 0}], ''],
  ['explicit decimal GST', [{price: 100, qty: 1, gstRate: 0.12}], ''],
  ['unknown HSN fallback', [{price: 100, qty: 1, hsn: 'unknown'}], ''],
  ['mixed rates and percentage coupon', [
    {price: 640, qty: 1, hsn: '1006'},
    {price: 190, qty: 2, hsn: '1512'},
    {price: 220, qty: 1, hsn: '0405'},
    {price: 180, qty: 1, hsn: '0902'}
  ], 'SAVE10'],
  ['percentage cap', [{price: 2240, qty: 1, hsn: '1508'}], 'SAVE10'],
  ['flat coupon', [{price: 400, qty: 1, hsn: '0405'}], 'FLAT50'],
  ['fractional paise rounding across lines', [
    {price: 123.45, qty: 1, hsn: '1006'},
    {price: 234.56, qty: 1, hsn: '0405'},
    {price: 345.67, qty: 1, hsn: '0902'}
  ], 'SAVE10'],
  ['zero-value line', [{price: 0, qty: 1, hsn: '1006'}], '']
];
for (const [name, items, coupon] of cases) {
  test(name, () => checkInvoice({items, coupon}));
}

test('coupon validation rejects invalid, expired and below-minimum codes', () => {
  for (const [code, subtotal] of [['NOPE', 1000], ['DIWALI20', 2000], ['SAVE10', 499.99], ['FLAT50', 299.99]]) {
    assert.equal(coupons.validate(code, subtotal).valid, false, code);
  }
  assert.equal(coupons.validate(' save10 ', 500).valid, true);
  assert.equal(coupons.calculateDiscount(2240, 'SAVE10'), 150);
});

test('order 1002 has independently verified discounted GST figures', () => {
  const order = orders.find(o => o.id === 1002);
  const actual = invoice.computeInvoiceFigures(order);
  assert.equal(actual.subtotal, 1020);
  assert.equal(actual.discount, 102);
  assert.equal(actual.tax, 45.90);
  assert.equal(actual.cgst, 22.95);
  assert.equal(actual.sgst, 22.95);
  assert.equal(actual.total, 963.90);
  assert.deepEqual(actual.rows.map(r => r.lineTax), [28.80, 17.10]);
});

test('GST split preserves odd-paise tax totals', () => {
  const actual = invoice.computeInvoiceFigures({
    items: [{price: 0.20, qty: 1, hsn: '1006'}], coupon: ''
  });
  assert.equal(actual.tax, 0.01);
  assert.equal(Math.round((actual.cgst + actual.sgst) * 100), 1);
});

test('empty invoice has zero amounts', () => {
  const actual = invoice.computeInvoiceFigures({items: [], coupon: ''});
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(actual[field], 0, field);
  }
  assert.deepEqual(actual.rows, []);
});
