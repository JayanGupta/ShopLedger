var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Synthetic, in-memory orders modelled on the requested scenarios, not DB records.
// HSN-only lines intentionally omit optional gstRate. Explicit rates below use
// percentage points (5, 12, 18), as computeInvoiceFigures expects.
// Amount tuples: subtotal, discount, tax, CGST, SGST, total.
var cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 HSN-only 5% and 12% items match checkout slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 2, name: 'Dal', sku: 'GRN-002', price: 165, qty: 2, hsn: '0713' },
        { id: 6, name: 'Ghee', sku: 'DRY-001', price: 450, qty: 1, hsn: '0405' }
      ]
    },
    invoice: [780, 0, 70.5, 35.25, 35.25, 850.5],
    pricing: [780, 0, 70.5, 35.25, 35.25, 850.5],
    invoiceRows: [['0713', 5, 330, 16.5], ['0405', 12, 450, 54]],
    pricingRates: [5, 12]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 SAVE10 discounts invoice amounts before HSN tax',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006' },
        { id: 4, name: 'Oil', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512' }
      ]
    },
    invoice: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    pricing: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    invoiceRows: [['1006', 5, 640, 28.8], ['1512', 5, 380, 17.1]],
    pricingRates: [5, 5]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 SAVE10 invoice honors the Rs150 cap on Rs2240',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { id: 5, name: 'Oil 5L', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508' }
      ]
    },
    invoice: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    pricing: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    invoiceRows: [['1508', 5, 2240, 104.5]],
    pricingRates: [5]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% items without a coupon agree',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { id: 8, name: 'Tea', sku: 'BEV-001', price: 140, qty: 2, hsn: '0902', gstRate: 18 },
        { id: 12, name: 'Sherbet', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
      ]
    },
    invoice: [640, 0, 115.2, 57.6, 57.6, 755.2],
    pricing: [640, 0, 115.2, 57.6, 57.6, 755.2],
    invoiceRows: [['0902', 18, 280, 50.4], ['2106', 18, 360, 64.8]],
    pricingRates: [18, 18]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1001 explicit percentage gstRate values agree without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 2, name: 'Dal', sku: 'GRN-002', price: 165, qty: 2, hsn: '0713', gstRate: 5 },
        { id: 6, name: 'Ghee', sku: 'DRY-001', price: 450, qty: 1, hsn: '0405', gstRate: 12 }
      ]
    },
    invoice: [780, 0, 70.5, 35.25, 35.25, 850.5],
    pricing: [780, 0, 70.5, 35.25, 35.25, 850.5],
    invoiceRows: [['0713', 5, 330, 16.5], ['0405', 12, 450, 54]],
    pricingRates: [5, 12]
  }
];

function amounts(result) {
  return [result.subtotal, result.discount, result.tax, result.cgst, result.sgst, result.total];
}

cases.forEach(function (scenario) {
  test(scenario.name, function () {
    var order = scenario.order;
    var before = JSON.parse(JSON.stringify(order));
    var actualInvoice = invoice.computeInvoiceFigures(order);
    var actualPricing = pricing.computeTotals(order.items, order.coupon);

    // Literal expected amounts and per-line GST protect checkout agreement.
    assert.deepStrictEqual(amounts(actualInvoice), scenario.invoice, 'invoice amounts');
    assert.deepStrictEqual(amounts(actualPricing), scenario.pricing, 'billed pricing amounts');
    assert.deepStrictEqual(actualInvoice.rows.map(function (row) {
      return [row.hsn, row.gstPercent, row.line, row.lineTax];
    }), scenario.invoiceRows, 'invoice GST breakdown');
    assert.deepStrictEqual(actualPricing.lines.map(function (line) {
      return line.gstPercent;
    }), scenario.pricingRates, 'pricing GST rates');
    assert.deepStrictEqual(order, before, 'calculations leave input unchanged');
  });
});

test('invoice matches checkout HSN slabs and capped pre-tax discount, including rendered GST', function () {
  var order = {
    id: 2001,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 2, hsn: '1006' },
      { id: 6, name: 'Ghee', sku: 'DRY-001', price: 450, qty: 2, hsn: '0405' },
      { id: 8, name: 'Tea', sku: 'BEV-001', price: 140, qty: 1, hsn: '0902' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  assert.deepStrictEqual(amounts(billed), [2320, 150, 184.45, 92.23, 92.22, 2354.45]);
  order.subtotal = billed.subtotal;
  order.discount = billed.discount;
  order.tax = billed.tax;
  order.total = billed.total;

  var calculated = invoice.computeInvoiceFigures(order);
  assert.deepStrictEqual(amounts(calculated), amounts(billed));
  assert.deepStrictEqual(calculated.rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.line, row.lineTax];
  }), [
    ['1006', 5, 1280, 59.86],
    ['0405', 12, 900, 101.02],
    ['0902', 18, 140, 23.57]
  ]);

  var html = invoice.render(order);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00<\/td>/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td[^>]*>₹184\.45<\/td>/);
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹2354\.45<\/td>/);
  [59.86, 101.02, 23.57].forEach(function (lineTax) {
    assert.ok(html.includes('₹' + lineTax.toFixed(2) + '</td>'), 'rendered line GST');
  });
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
