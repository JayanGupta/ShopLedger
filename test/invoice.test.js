const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');

test('CURRENT BEHAVIOUR: #1002-shaped order applies 18% and discounts GST', () => {
  const value = invoice.computeInvoiceFigures({items:[{price:1020,qty:1,hsn:'1006'}],coupon:'SAVE10'});
  assert.deepEqual([value.discount,value.tax,value.total],[120.36,183.6,1083.24]);
});
test('CURRENT BEHAVIOUR: #1004-shaped invoice ignores discount cap', () => {
  const value = invoice.computeInvoiceFigures({items:[{price:2240,qty:1,hsn:'1508'}],coupon:'SAVE10'});
  assert.equal(value.discount,264.32);
  assert.equal(value.tax,403.2);
});
test('CURRENT BEHAVIOUR: mixed HSN items default to 18%', () => {
  const value = invoice.computeInvoiceFigures({items:[{price:100,qty:2,hsn:'1006'},{price:200,qty:1,hsn:'0405'}]});
  assert.equal(value.tax,72);
  assert.deepEqual(value.rows.map(row=>row.gstPercent),[18,18]);
});
