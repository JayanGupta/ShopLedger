var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function order(id, items, coupon) {
  return {
    id: id,
    items: items,
    coupon: coupon
  };
}

test('CURRENT BEHAVIOUR: invoice #1001 retains pre-discount 5% and 12% GST', function () {
  var items = [
    { id: 'rice', name: 'Rice', price: 500, qty: 1, hsn: '1006', gstRate: 5 },
    { id: 'ghee', name: 'Ghee', price: 500, qty: 1, hsn: '0405', gstRate: 12 }
  ];
  var invoiceFigures = invoice.computeInvoiceFigures(order('1001', items));
  var pricingTotals = pricing.computeTotals(items);

  assert.deepEqual(invoiceFigures, {
    subtotal: 1000,
    discount: 0,
    tax: 85,
    cgst: 42.5,
    sgst: 42.5,
    total: 1085,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 500, gstPercent: 5, line: 500, lineTax: 25 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 60 }
    ]
  });
  assert.equal(invoiceFigures.total, pricingTotals.total);
  assert.equal(invoiceFigures.tax, pricingTotals.tax);
});

test('invoice #1002 applies SAVE10 before GST', function () {
  var items = [
    { id: 'rice', name: 'Rice', price: 500, qty: 1, hsn: '1006', gstRate: 5 },
    { id: 'ghee', name: 'Ghee', price: 500, qty: 1, hsn: '0405', gstRate: 12 }
  ];
  var invoiceFigures = invoice.computeInvoiceFigures(order('1002', items, 'SAVE10'));
  var pricingTotals = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(invoiceFigures, {
    subtotal: 1000,
    discount: 100,
    tax: 76.5,
    cgst: 38.25,
    sgst: 38.25,
    total: 976.5,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 500, gstPercent: 5, line: 500, lineTax: 22.5 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 54 }
    ]
  });
  assert.equal(pricingTotals.discount, 100);
  assert.equal(pricingTotals.tax, 76.5);
  assert.equal(invoiceFigures.total, pricingTotals.total);
});

test('invoice #1004 applies the SAVE10 maximum discount before GST', function () {
  var items = [
    { id: 'rice', name: 'Rice', price: 1120, qty: 1, hsn: '1006', gstRate: 5 },
    { id: 'ghee', name: 'Ghee', price: 1120, qty: 1, hsn: '0405', gstRate: 12 }
  ];
  var invoiceFigures = invoice.computeInvoiceFigures(order('1004', items, 'SAVE10'));
  var pricingTotals = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    cgst: 88.83,
    sgst: 88.82,
    total: 2267.65,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 1120, gstPercent: 5, line: 1120, lineTax: 52.25 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 1120, gstPercent: 12, line: 1120, lineTax: 125.4 }
    ]
  });
  assert.equal(pricingTotals.discount, 150);
  assert.equal(pricingTotals.total, 2267.65);
  assert.equal(invoiceFigures.total, pricingTotals.total);
});

test('CURRENT BEHAVIOUR: invoice #1008 keeps all-18% GST split evenly', function () {
  var items = [
    { id: 'tea', name: 'Tea', price: 750, qty: 2, hsn: '0902', gstRate: 18 },
    { id: 'coffee', name: 'Coffee', price: 250, qty: 1, hsn: '0901', gstRate: 18 }
  ];
  var invoiceFigures = invoice.computeInvoiceFigures(order('1008', items));
  var pricingTotals = pricing.computeTotals(items);

  assert.deepEqual(invoiceFigures, {
    subtotal: 1750,
    discount: 0,
    tax: 315,
    cgst: 157.5,
    sgst: 157.5,
    total: 2065,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 2, price: 750, gstPercent: 18, line: 1500, lineTax: 270 },
      { name: 'Coffee', sku: '-', hsn: '0901', qty: 1, price: 250, gstPercent: 18, line: 250, lineTax: 45 }
    ]
  });
  assert.equal(invoiceFigures.total, pricingTotals.total);
  assert.equal(invoiceFigures.tax, pricingTotals.tax);
});

test('invoice #1004 matches checkout when SAVE10 is capped and GST comes from HSN', function () {
  var items = [
    {
      id: 5,
      sku: 'OIL-002',
      name: 'Cold-Pressed Groundnut Oil 5L',
      hsn: '1508',
      price: 1120,
      qty: 2
    }
  ];
  var invoiceFigures = invoice.computeInvoiceFigures(order('1004', items, 'SAVE10'));
  var pricingTotals = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      {
        name: 'Cold-Pressed Groundnut Oil 5L',
        sku: 'OIL-002',
        hsn: '1508',
        qty: 2,
        price: 1120,
        gstPercent: 5,
        line: 2240,
        lineTax: 104.5
      }
    ]
  });
  assert.equal(invoiceFigures.subtotal, pricingTotals.subtotal);
  assert.equal(invoiceFigures.discount, pricingTotals.discount);
  assert.equal(invoiceFigures.tax, pricingTotals.tax);
  assert.equal(invoiceFigures.total, pricingTotals.total);
});
