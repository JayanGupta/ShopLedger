const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  { name: 'mixed slabs', items: [{name:'Tea', hsn:'0902', price:140, qty:2}, {name:'Dal', hsn:'0713', price:165, qty:2}], coupon:'', checkout:[610,0,66.9,676.9] },
  { name: 'SAVE10', items: [{name:'Rice', hsn:'1006', price:640, qty:1}, {name:'Oil', hsn:'1512', price:190, qty:2}], coupon:'SAVE10', checkout:[1020,102,45.9,963.9] },
  { name: 'capped SAVE10', items: [{name:'Oil', hsn:'1508', price:1120, qty:2}], coupon:'SAVE10', checkout:[2240,150,104.5,2194.5] },
  { name: '18 percent', items: [{name:'Tea', hsn:'0902', price:140, qty:1}, {name:'Sherbet', hsn:'2106', price:180, qty:2}], coupon:'', checkout:[500,0,90,590] }
];
for (const c of cases) {
  test('invoice matches checkout: ' + c.name, () => {
    const result = invoice.computeInvoiceFigures(c);
    const checkout = pricing.computeTotals(c.items, c.coupon);
    assert.deepEqual([result.subtotal,result.discount,result.tax,result.total], c.checkout);
    assert.deepEqual([checkout.subtotal,checkout.discount,checkout.tax,checkout.total], c.checkout);
  });
}
test('invoice matches checkout including per-line GST after coupon', () => {
  const order = cases[1];
  const actual = invoice.computeInvoiceFigures(order);
  const expected = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual([actual.subtotal, actual.discount, actual.tax, actual.cgst, actual.sgst, actual.total],
    [expected.subtotal, expected.discount, expected.tax, expected.cgst, expected.sgst, expected.total]);
  assert.deepEqual(actual.rows.map(r => [r.gstPercent, r.lineTax]), expected.lines.map(l => [l.gstPercent, l.tax]));
});
