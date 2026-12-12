// Changes made by RCninjax: Add focused ticket 1 characterization and regression coverage.
var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Changes made by RCninjax: Preserve existing rate handling and invoice rendering.

test('characterization: explicit GST rate is applied and tax is split evenly', function () {
  var order = {
    id: 42,
    coupon: '',
    items: [{ name: 'Test item', price: 100, qty: 2, gstRate: 12 }]
  };

  assert.deepEqual(invoice.computeInvoiceFigures(order), {
    subtotal: 200,
    discount: 0,
    tax: 24,
    cgst: 12,
    sgst: 12,
    total: 224,
    rows: [{
      name: 'Test item',
      sku: '-',
      hsn: '-',
      qty: 2,
      price: 100,
      gstPercent: 12,
      line: 200,
      lineTax: 24
    }]
  });
});

test('characterization: rendered invoice escapes item text and shows ledger mismatch notice', function () {
  var html = invoice.render({
    id: 43,
    date: '2022-01-01',
    customer: '<Buyer & Co>',
    coupon: '',
    subtotal: 100,
    discount: 0,
    tax: 5,
    total: 110,
    items: [{ name: '<Rice & grain>', sku: 'A&B', hsn: '1006', price: 100, qty: 1 }]
  });

  assert.match(html, /&lt;Buyer &amp; Co&gt;/);
  assert.match(html, /&lt;Rice &amp; grain&gt;/);
  assert.match(html, /Accountant Reconciliation Notice/);
});

// Changes made by RCninjax: Verify invoice figures match HSN pricing and coupon limits.
test('regression: invoice figures match HSN pricing with a capped coupon', function () {
  var items = [
    { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 1000, qty: 1 },
    { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 1000, qty: 1 }
  ];
  var order = { coupon: 'SAVE10', items: items };
  var expected = pricing.computeTotals(items, 'SAVE10');
  var actual = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total,
    rows: actual.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    })
  }, {
    subtotal: expected.subtotal,
    discount: expected.discount,
    tax: expected.tax,
    cgst: expected.cgst,
    sgst: expected.sgst,
    total: expected.total,
    rows: expected.lines.map(function (line) {
      return { gstPercent: line.gstPercent, lineTax: line.tax };
    })
  });
});


// Changes made by RCninjax: Cover tax-only mismatches in the invoice warning.
test('regression: invoice warns when GST differs even if the total matches', function () {
  var html = invoice.render({
    id: 44,
    date: '2022-01-02',
    customer: 'Test buyer',
    coupon: '',
    subtotal: 100,
    discount: 0,
    tax: 4.99,
    total: 105,
    items: [{ name: 'Rice', sku: 'RICE', hsn: '1006', price: 100, qty: 1 }]
  });

  assert.match(html, /Order Ledger recorded GST/);
});


