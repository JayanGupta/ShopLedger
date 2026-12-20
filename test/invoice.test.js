const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// These synthetic lines mirror the scenario types. Checkout stores HSN and omits gstRate.
function makeOrder(prices, hsns, coupon) {
  const items = prices.map((price, index) => ({
    id: index + 1,
    sku: 'SKU-' + (index + 1),
    name: 'Product ' + (index + 1),
    price,
    qty: 1,
    hsn: hsns[index]
  }));
  return { items, coupon };
}

function figures(totals, lines, taxField) {
  return {
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    cgst: totals.cgst,
    sgst: totals.sgst,
    total: totals.total,
    rates: lines.map(line => line.gstPercent),
    lineTaxes: lines.map(line => line[taxField])
  };
}

function compare(order, expectedInvoice, expectedCheckout) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(checkout, checkout.lines, 'tax'), expectedCheckout);
  assert.deepEqual(figures(printed, printed.rows, 'lineTax'), expectedInvoice);
}

test('CURRENT BEHAVIOUR: #1001 uses the 5% and 12% HSN slabs', () => {
  const order = makeOrder([500, 200], ['1006', '0405'], '');
  const expected = {
    subtotal: 700, discount: 0, tax: 49, cgst: 24.5, sgst: 24.5, total: 749,
    rates: [5, 12], lineTaxes: [25, 24]
  };
  compare(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', () => {
  const order = makeOrder([600], ['1006'], 'SAVE10');
  const expected = {
    subtotal: 600, discount: 60, tax: 27, cgst: 13.5, sgst: 13.5, total: 567,
    rates: [5], lineTaxes: [27]
  };
  compare(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1004 caps SAVE10 at ₹150 before GST', () => {
  const order = makeOrder([2240], ['0902'], 'SAVE10');
  const expected = {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
    rates: [18], lineTaxes: [376.2]
  };
  compare(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 18% items without a coupon match checkout', () => {
  const order = makeOrder([300, 200], ['0902', '0901'], '');
  compare(order, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rates: [18, 18], lineTaxes: [54, 36]
  }, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rates: [18, 18], lineTaxes: [54, 36]
  });
});

test('invoice matches checkout for mixed GST with a capped SAVE10 coupon', () => {
  const order = makeOrder([1400, 840], ['1006', '0405'], 'SAVE10');
  const expected = {
    subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36,
    rates: [5, 12], lineTaxes: [65.31, 94.05]
  };

  compare(order, expected, expected);
});
