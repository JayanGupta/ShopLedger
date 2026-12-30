var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  // Checkout-created order lines have HSN but no explicit GST override.
  return { id: id, name: name, sku: 'TEST-' + id, hsn: hsn, price: price, qty: qty, gstRate: undefined };
}

function figures(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

var scenarios = [
  {
    name: '#1001-style 5%/12% HSN invoice matches checkout',
    order: {
      id: 1001,
      coupon: '',
      items: [item(2, 'Pulses', '0713', 165, 2), item(7, 'Butter', '0405', 260, 1)]
    },
    checkout: { subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7 },
    currentInvoice: { subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7 },
    currentRows: [
      { name: 'Pulses', sku: 'TEST-2', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Butter', sku: 'TEST-7', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  },
  {
    name: '#1002 SAVE10 reduces taxable value before HSN GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [item(1, 'Rice', '1006', 640, 1), item(4, 'Sunflower oil', '1512', 190, 2)]
    },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    currentInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    currentRows: [
      { name: 'Rice', sku: 'TEST-1', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower oil', sku: 'TEST-4', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  },
  {
    name: '#1004 SAVE10 invoice discount respects the Rs150 checkout cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item(5, 'Groundnut oil', '1508', 1120, 2)]
    },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    currentInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    currentRows: [
      { name: 'Groundnut oil', sku: 'TEST-5', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  },
  {
    name: '#1008 all-18% invoice without a coupon matches checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [item(8, 'Tea', '0902', 140, 1), item(12, 'Kokum concentrate', '2106', 180, 2)]
    },
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    currentInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    currentRows: [
      { name: 'Tea', sku: 'TEST-8', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum concentrate', sku: 'TEST-12', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }
];

scenarios.forEach(function (scenario) {
  test('CURRENT BEHAVIOUR: ' + scenario.name, function () {
    var order = scenario.order;
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures(checkout), scenario.checkout);
    assert.deepStrictEqual(actual, Object.assign({}, scenario.currentInvoice, { rows: scenario.currentRows }));
  });
});

test('invoice matches checkout HSN slabs, pretax coupon caps and GST split', function () {
  scenarios.forEach(function (scenario) {
    var order = scenario.order;
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures(actual), figures(checkout), 'Order #' + order.id + ' invoice must match checkout');
    assert.deepStrictEqual(actual.rows.map(function (row) {
      return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
    }), checkout.lines.map(function (line) {
      return { gstPercent: line.gstPercent, line: line.gross, lineTax: line.tax };
    }), 'Order #' + order.id + ' line GST must match checkout');
  });
});

test('invoice matches checkout for GST overrides, fallback and penny rounding', function () {
  var cases = [
    { hsn: '0405', rate: 5, price: 100, percent: 5, tax: 5, cgst: 2.5, sgst: 2.5, total: 105 },
    { hsn: '0405', rate: 0.05, price: 100, percent: 5, tax: 5, cgst: 2.5, sgst: 2.5, total: 105 },
    { hsn: '0405', rate: 0, price: 100, percent: 0, tax: 0, cgst: 0, sgst: 0, total: 100 },
    { hsn: '9999', rate: undefined, price: 100, percent: 18, tax: 18, cgst: 9, sgst: 9, total: 118 },
    { hsn: '0713', rate: undefined, price: 0.1, percent: 5, tax: 0.01, cgst: 0.01, sgst: 0, total: 0.11 }
  ];

  cases.forEach(function (entry) {
    var line = item(20, 'Rate fixture', entry.hsn, entry.price, 1);
    line.gstRate = entry.rate;
    var order = { items: [line], coupon: '' };
    var before = JSON.stringify(order);
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures(actual), {
      subtotal: entry.price, discount: 0, tax: entry.tax,
      cgst: entry.cgst, sgst: entry.sgst, total: entry.total
    });
    assert.deepStrictEqual(figures(actual), figures(checkout));
    assert.equal(actual.rows[0].gstPercent, entry.percent);
    assert.equal(actual.rows[0].lineTax, entry.tax);
    assert.equal(JSON.stringify(order), before, 'Calculation must not mutate the order');
  });
});

test('printed invoice preserves checkout totals, line GST and discounted rounding', function () {
  var rounded = {
    order: {
      id: 2001,
      coupon: 'SAVE10',
      items: [item(21, 'Rounded pulses', '0713', 165.55, 3), item(22, 'Rounded butter', '0405', 7.31, 1)]
    },
    checkout: { subtotal: 503.96, discount: 50.4, tax: 23.14, cgst: 11.57, sgst: 11.57, total: 476.7 }
  };

  scenarios.concat([rounded]).forEach(function (scenario) {
    var order = Object.assign({}, scenario.order, scenario.checkout);
    var checkout = pricing.computeTotals(order.items, order.coupon);
    var actual = invoice.computeInvoiceFigures(order);
    var html = invoice.render(order);

    assert.deepStrictEqual(figures(checkout), scenario.checkout);
    assert.deepStrictEqual(figures(actual), scenario.checkout);
    assert.ok(html.includes('Invoice Total</td><td class="r">₹' + checkout.total.toFixed(2) + '</td>'));
    assert.ok(html.includes('CGST + SGST (Total GST)</td><td class="r">₹' + checkout.tax.toFixed(2) + '</td>'));
    assert.equal(html.includes('Accountant Reconciliation Notice:'), false);

    checkout.lines.forEach(function (line, index) {
      var original = order.items[index];
      var cells = '<td class="r">' + original.qty + '</td>' +
        '<td class="r">₹' + original.price.toFixed(2) + '</td>' +
        '<td class="r">' + line.gstPercent + '%</td>' +
        '<td class="r">₹' + line.tax.toFixed(2) + '</td>';
      assert.ok(html.includes(cells), 'Order #' + order.id + ' printed line GST must match checkout');
    });
  });
});
