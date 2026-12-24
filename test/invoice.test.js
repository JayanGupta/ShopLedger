var assert = require('node:assert/strict');
var test = require('node:test');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(id, name, price, qty, hsn, gstRate) {
  return {
    id: id,
    sku: 'TEST-' + id,
    name: name,
    price: price,
    qty: qty,
    hsn: hsn,
    gstRate: gstRate
  };
}

function assertInvoice(order, expected) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual(
    {
      subtotal: printed.subtotal,
      discount: printed.discount,
      tax: printed.tax,
      cgst: printed.cgst,
      sgst: printed.sgst,
      total: printed.total
    },
    expected
  );

  return { checkout: checkout, printed: printed };
}

test('CURRENT BEHAVIOUR: invoice #1001 calculates mixed 5% and 12% GST without a coupon', function () {
  var result = assertInvoice({
    id: 1001,
    coupon: '',
    items: [
      item(1, 'Rice', 90, 1, '1006', 5),
      item(2, 'Ghee', 520, 1, '0405', 12)
    ]
  }, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    cgst: 33.45,
    sgst: 33.45,
    total: 676.9
  });

  assert.strictEqual(result.printed.total, result.checkout.total);
  assert.strictEqual(result.printed.tax, result.checkout.tax);
});

test('CURRENT BEHAVIOUR: invoice #1002 matches checkout when SAVE10 applies', function () {
  var result = assertInvoice({
    id: 1002,
    coupon: 'SAVE10',
    items: [item(3, 'Rice', 1020, 1, '1006', 5)]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9
  });

  assert.strictEqual(result.printed.discount, result.checkout.discount);
  assert.strictEqual(result.printed.tax, result.checkout.tax);
  assert.strictEqual(result.printed.total, result.checkout.total);
});

test('CURRENT BEHAVIOUR: invoice #1004 matches checkout with the SAVE10 discount cap', function () {
  var result = assertInvoice({
    id: 1004,
    coupon: 'SAVE10',
    items: [item(4, 'Wholesale rice', 2240, 1, '1006', 5)]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5
  });

  assert.strictEqual(result.printed.discount, result.checkout.discount);
  assert.strictEqual(result.printed.tax, result.checkout.tax);
  assert.strictEqual(result.checkout.total, 2194.5);
});

test('CURRENT BEHAVIOUR: invoice #1008 calculates an all-18% order without a coupon', function () {
  var result = assertInvoice({
    id: 1008,
    coupon: '',
    items: [item(5, 'Packaged tea', 500, 1, '0902', 18)]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590
  });

  assert.strictEqual(result.printed.total, result.checkout.total);
  assert.strictEqual(result.printed.tax, result.checkout.tax);
});

test('invoice matches checkout totals for HSN GST and capped SAVE10', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{
      id: 4,
      sku: 'TEST-4',
      name: 'Wholesale rice',
      price: 2240,
      qty: 1,
      hsn: '1006'
    }]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual(
    {
      subtotal: printed.subtotal,
      discount: printed.discount,
      tax: printed.tax,
      cgst: printed.cgst,
      sgst: printed.sgst,
      total: printed.total
    },
    {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }
  );
  assert.strictEqual(printed.rows[0].gstPercent, 5);
  assert.strictEqual(printed.rows[0].lineTax, 104.5);
});
