var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');

test('1002 prints SAVE10 on the subtotal and GST on discounted rice and oil', function () {
  var html = invoice.render({
    id: 1002, coupon: 'SAVE10', total: 963.90,
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
    ]
  });
  var text = html.replace(/<[^>]+>/g, '');
  assert.ok(text.includes('Invoice Total₹963.90'));
  assert.ok(text.includes('CGST + SGST (Total GST)₹45.90'));
  assert.ok(text.includes('Coupon Discount (SAVE10)-₹102.00'));
  assert.ok(html.includes('SKU: GRN-001'));
  assert.ok(!html.includes('Accountant Reconciliation Notice'));
});

test('SAVE10 caps the discount at ₹150 before GST', function () {
  var bill = invoice.computeInvoiceFigures({
    coupon: 'SAVE10', items: [{ hsn: '1006', price: 2240, qty: 1 }]
  });
  assert.deepEqual([bill.discount, bill.tax, bill.total], [150, 104.50, 2194.50]);
});

test('mixed HSN slabs apply without a coupon', function () {
  var bill = invoice.computeInvoiceFigures({
    items: ['1006', '0405', '0902'].map(function (hsn) {
      return { hsn: hsn, price: 100, qty: 1 };
    })
  });
  assert.deepEqual(bill.rows.map(function (row) {
    return [row.gstPercent, row.lineTax, row.line];
  }), [[5, 5, 100], [12, 12, 100], [18, 18, 100]]);
  assert.equal(bill.total, 335);
});

test('FLAT50 apportions the discount and rounds tax per line', function () {
  var bill = invoice.computeInvoiceFigures({
    coupon: 'FLAT50',
    items: [{ hsn: '1006', price: 100, qty: 1 }, { hsn: '0405', price: 200, qty: 1 }]
  });
  assert.deepEqual(bill.rows.map(function (row) { return row.lineTax; }), [4.17, 20]);
  assert.deepEqual([bill.cgst, bill.sgst, bill.total], [12.09, 12.08, 274.17]);
});
