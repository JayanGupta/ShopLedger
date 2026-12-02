const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function calculate(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

function assertInvoice(actual, expected) {
  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total,
    rows: actual.rows.map(({ hsn, gstPercent, line, lineTax }) => ({ hsn, gstPercent, line, lineTax }))
  }, expected);
}

function assertCheckout(actual, expected) {
  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total
  }, expected);
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without a coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      item('5% item', 140, 2, '1006', 5),
      item('12% item', 165, 2, '0405', 12)
    ]
  };
  const { invoice: result, checkout } = calculate(order);

  assertInvoice(result, {
    subtotal: 610,
    discount: 0,
    tax: 53.6,
    cgst: 26.8,
    sgst: 26.8,
    total: 663.6,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 280, lineTax: 14 },
      { hsn: '0405', gstPercent: 12, line: 330, lineTax: 39.6 }
    ]
  });
  assertCheckout(checkout, { subtotal: 610, discount: 0, tax: 53.6, cgst: 26.8, sgst: 26.8, total: 663.6 });
  assert.equal(result.tax, checkout.tax);
  assert.equal(result.total, checkout.total);
});

test('invoice matches checkout for #1002 SAVE10 below the discount cap', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item('Rice', 640, 1, '1006', 5),
      item('Sunflower oil', 190, 2, '1512', 5)
    ]
  };
  const { invoice: result, checkout } = calculate(order);

  assertInvoice(result, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 640, lineTax: 28.8 },
      { hsn: '1512', gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assertCheckout(checkout, { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 });
  assert.equal(result.total, checkout.total);
  assert.equal(result.discount, checkout.discount);
  assert.equal(result.tax, checkout.tax);
});

test('invoice matches checkout for #1004 SAVE10 at the ₹150 discount cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [item('Groundnut oil', 1120, 2, '1508', 5)]
  };
  const { invoice: result, checkout } = calculate(order);

  assertInvoice(result, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [{ hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
  assertCheckout(checkout, { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 });
  assert.equal(result.discount, checkout.discount);
  assert.equal(result.tax, checkout.tax);
  assert.equal(result.total, checkout.total);
});

test('invoice matches checkout for #1004 with HSN GST and capped SAVE10 discount', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [item('Groundnut oil', 1120, 2, '1508')]
  };
  const { invoice: result, checkout } = calculate(order);

  assertInvoice(result, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [{ hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
  assertCheckout(checkout, { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: #1008 all-18% items without a coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      item('Packaged tea', 140, 1, '0902', 18),
      item('Sherbet concentrate', 180, 2, '2106', 18)
    ]
  };
  const { invoice: result, checkout } = calculate(order);

  assertInvoice(result, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { hsn: '0902', gstPercent: 18, line: 140, lineTax: 25.2 },
      { hsn: '2106', gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assertCheckout(checkout, { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 });
  assert.equal(result.tax, checkout.tax);
  assert.equal(result.total, checkout.total);
});
