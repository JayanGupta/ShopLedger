var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function figures(items, coupon) {
  return {
    printed: invoice.computeInvoiceFigures({ items: items, coupon: coupon }),
    billed: pricing.computeTotals(items, coupon)
  };
}

function amounts(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

test('#1001-style mixed basket uses 5% and 12% HSN slabs without a coupon', function () {
  var { printed, billed } = figures([
    { name: 'Rice', price: 50, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 200, qty: 1, hsn: '0405' }
  ], null);

  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(printed.rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(printed.rows.map(row => row.lineTax), [5, 24]);
  assert.deepEqual(amounts(printed), {
    subtotal: 300, discount: 0, tax: 29, cgst: 14.50, sgst: 14.50, total: 329
  });
});

test('#1002 applies SAVE10 before 5% GST', function () {
  var { printed, billed } = figures([
    { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
    { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
  ], 'SAVE10');

  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(printed.rows.map(row => row.lineTax), [28.80, 17.10]);
  assert.deepEqual(amounts(printed), {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90
  });
});

test('#1004 caps SAVE10 at 150 before GST on a 2240 subtotal', function () {
  var { printed, billed } = figures([
    { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }
  ], 'SAVE10');

  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(amounts(printed), {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50
  });
});

test('#1008 matches checkout for 18% items without a coupon', function () {
  var { printed, billed } = figures([
    { name: 'Tea', price: 100, qty: 2, hsn: '0902' },
    { name: 'Coffee', price: 150, qty: 1, hsn: '0901', gstRate: 18 }
  ], null);

  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(amounts(printed), {
    subtotal: 350, discount: 0, tax: 63, cgst: 31.50, sgst: 31.50, total: 413
  });
  assert.deepEqual(printed.rows.map(row => row.lineTax), [36, 27]);
});

test('#1003 allocates FLAT50 before computing each line GST and splitting odd paise', function () {
  var { printed, billed } = figures([
    { name: 'Ghee', price: 260, qty: 1, hsn: '0405' },
    { name: 'Tea', price: 140, qty: 1, hsn: '0902' }
  ], 'FLAT50');

  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(amounts(printed), {
    subtotal: 400, discount: 50, tax: 49.35, cgst: 24.68, sgst: 24.67, total: 399.35
  });
  assert.deepEqual(printed.rows.map(row => row.gstPercent), [12, 18]);
  assert.deepEqual(printed.rows.map(row => row.lineTax), [27.30, 22.05]);
});
