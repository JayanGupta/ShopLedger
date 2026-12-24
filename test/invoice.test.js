var test = require('node:test');
var assert = require('node:assert');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var scenarios = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'R1', hsn: '1006', price: 280, qty: 1 },
      { name: 'Ghee', sku: 'G1', hsn: '0405', price: 330, qty: 1 }
    ],
    // Previously used 18% for both HSNs; now preserve the checkout slabs.
    current: { subtotal: 610, discount: 0, tax: 53.6, cgst: 26.8, sgst: 26.8, total: 663.6 },
    checkout: { subtotal: 610, discount: 0, tax: 53.6, cgst: 26.8, sgst: 26.8, total: 663.6 },
    invoiceRates: [5, 12],
    invoiceLineTax: [14, 39.6]
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'R2', hsn: '1006', price: 640, qty: 1 },
      { name: 'Sunflower oil', sku: 'O1', hsn: '1512', price: 190, qty: 2 }
    ],
    // Previously discounted the tax-inclusive amount; checkout discounts before GST.
    current: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    invoiceRates: [5, 5],
    invoiceLineTax: [28.8, 17.1]
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut oil', sku: 'O2', hsn: '1508', price: 1120, qty: 2 }
    ],
    // Previously ignored SAVE10's cap; checkout caps the discount at 150.
    current: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    invoiceRates: [5],
    invoiceLineTax: [104.5]
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'T1', hsn: '0902', price: 140, qty: 1 },
      { name: 'Sherbet', sku: 'S1', hsn: '2106', price: 180, qty: 2 }
    ],
    current: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    invoiceRates: [18, 18],
    invoiceLineTax: [25.2, 64.8]
  }
];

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

scenarios.forEach(function (scenario) {
  test('CURRENT BEHAVIOUR: #' + scenario.id + ' invoice and checkout figures', function () {
    var order = { id: scenario.id, items: scenario.items, coupon: scenario.coupon };
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures(actual), scenario.current);
    assert.deepStrictEqual(figures(checkout), scenario.checkout);
    assert.deepStrictEqual(actual.rows.map(function (row) { return row.gstPercent; }), scenario.invoiceRates);
    assert.deepStrictEqual(actual.rows.map(function (row) { return row.lineTax; }), scenario.invoiceLineTax);
  });
});

scenarios.forEach(function (scenario) {
  test('EXPECTED BEHAVIOUR: #' + scenario.id + ' invoice matches checkout', function () {
    var order = { id: scenario.id, items: scenario.items, coupon: scenario.coupon };
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures(actual), figures(checkout));
    assert.deepStrictEqual(actual.rows.map(function (row) {
      return { gross: row.line, gstPercent: row.gstPercent, tax: row.lineTax };
    }), checkout.lines.map(function (line) {
      return { gross: line.gross, gstPercent: line.gstPercent, tax: line.tax };
    }));
    var html = invoice.render(order);
    assert.ok(html.includes('<td>CGST</td><td class="r">₹' + checkout.cgst.toFixed(2)));
    assert.ok(html.includes('<td>SGST</td><td class="r">₹' + checkout.sgst.toFixed(2)));
  });
});
