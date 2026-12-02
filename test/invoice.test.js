var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function amounts(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

function calculate(order) {
  return {
    printed: invoice.computeInvoiceFigures(order),
    billed: pricing.computeTotals(order.items, order.coupon)
  };
}

test('invoice matches checkout for mixed GST slabs and capped SAVE10', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Dal', sku: 'DAL', hsn: '0713', price: 280, qty: 4 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 560, qty: 2 }
    ]
  };
  var result = calculate(order);

  assert.deepEqual(amounts(result.billed), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  assert.deepEqual(amounts(result.printed), amounts(result.billed));
  assert.deepEqual(result.printed.rows, [
    { name: 'Dal', sku: 'DAL', hsn: '0713', qty: 4, price: 280, gstPercent: 5, line: 1120, lineTax: 52.25 },
    { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 2, price: 560, gstPercent: 12, line: 1120, lineTax: 125.40 }
  ]);
});

test('CURRENT BEHAVIOUR: #1001-style invoice uses the 5% and 12% HSN slabs', function () {
  // Checkout order lines carry HSN but omit the optional gstRate override.
  var order = {
    coupon: '',
    items: [
      { name: 'Dal', hsn: '0713', price: 165, qty: 2 },
      { name: 'Ghee', hsn: '0405', price: 140, qty: 2 }
    ]
  };
  var result = calculate(order);

  assert.deepEqual(amounts(result.printed), amounts(result.billed));
  assert.deepEqual(amounts(result.billed), {
    subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10
  });
  assert.deepEqual(result.printed.rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.lineTax];
  }), [['0713', 5, 16.50], ['0405', 12, 33.60]]);
  assert.deepEqual(result.billed.lines.map(function (line) {
    return [line.hsn, line.gstPercent, line.tax];
  }), [['0713', 5, 16.50], ['0405', 12, 33.60]]);
});

test('CURRENT BEHAVIOUR: #1002-style SAVE10 reduces the GST base at checkout and on the invoice', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ name: 'Tea', hsn: '0902', price: 300, qty: 2 }]
  };
  var result = calculate(order);

  assert.deepEqual(amounts(result.printed), amounts(result.billed));
  assert.deepEqual(amounts(result.billed), {
    subtotal: 600, discount: 60, tax: 97.20, cgst: 48.60, sgst: 48.60, total: 637.20
  });
  assert.equal(result.printed.rows[0].lineTax, 97.20);
  assert.equal(result.billed.lines[0].tax, 97.20);
});

test('CURRENT BEHAVIOUR: #1004-style invoice applies the SAVE10 cap on 2240 rupees', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ name: 'Coffee', hsn: '0901', price: 560, qty: 4 }]
  };
  var result = calculate(order);

  assert.deepEqual(amounts(result.printed), amounts(result.billed));
  assert.deepEqual(amounts(result.billed), {
    subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20
  });
  assert.equal(result.printed.rows[0].lineTax, 376.20);
  assert.equal(result.billed.lines[0].tax, 376.20);
});

test('CURRENT BEHAVIOUR: #1008-style all-18% invoice matches checkout without a coupon', function () {
  var order = {
    coupon: '',
    items: [
      { name: 'Coffee', hsn: '0901', gstRate: 18, price: 210, qty: 2 },
      { name: 'Tea', hsn: '0902', price: 125, qty: 1 }
    ]
  };
  var result = calculate(order);

  assert.deepEqual(amounts(result.printed), {
    subtotal: 545, discount: 0, tax: 98.10, cgst: 49.05, sgst: 49.05, total: 643.10
  });
  assert.deepEqual(amounts(result.billed), amounts(result.printed));
  assert.deepEqual(result.printed.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), [[18, 75.60], [18, 22.50]]);
  assert.deepEqual(result.billed.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }), [[18, 75.60], [18, 22.50]]);
});
