'use strict';

// RED regression contract: printable figures must agree with original checkout.
// Run: node --test test/invoice-regression.test.js
// Reads the database once into isolated memory; never imports server/store or writes files.
// Existing characterization tests intentionally assert the old, defective behavior.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

const orders = JSON.parse(readFileSync(join(__dirname, '../data/db.json'), 'utf8')).orders;
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
freeze(orders);

function amounts(value) {
  return { subtotal: value.subtotal, discount: value.discount, tax: value.tax, total: value.total };
}

// Inspect actual amounts in the printable HTML, not just the calculation helper.
function renderedAmounts(order) {
  const html = invoice.render(order);
  function extract(pattern, label) {
    const match = html.match(pattern);
    assert.ok(match, `Printable HTML must contain ${label}`);
    const value = Number(match[1]);
    assert.ok(Number.isFinite(value), `${label} must be numeric`);
    return value;
  }
  return {
    subtotal: extract(/Gross Subtotal<\/td><td[^>]*>₹([\d.-]+)/, 'subtotal'),
    discount: html.includes('Coupon Discount (')
      ? extract(/Coupon Discount \([^<]*\)<\/td><td[^>]*>-₹([\d.-]+)/, 'discount') : 0,
    tax: extract(/CGST \+ SGST \(Total GST\)<\/td><td[^>]*>₹([\d.-]+)/, 'GST'),
    total: extract(/Invoice Total<\/td><td[^>]*>₹([\d.-]+)/, 'total')
  };
}

// Literal saved checkout values, independent of invoice implementation.
const expectedOrders = [
  [1001, 610, 0, 66.9, 676.9],
  [1002, 1020, 102, 45.9, 963.9],
  [1003, 400, 50, 49.35, 399.35],
  [1004, 2240, 150, 104.5, 2194.5],
  [1005, 1000, 50, 91.96, 1041.96],
  [1006, 1210, 60.5, 155.61, 1305.11],
  [1007, 1280, 0, 127, 1407],
  [1008, 500, 0, 90, 590]
].map(([id, subtotal, discount, tax, total]) => ({ id, subtotal, discount, tax, total }));

test('control: all eight saved orders and current checkout match literal original values', () => {
  assert.deepEqual(orders.map(o => o.id).sort(), expectedOrders.map(o => o.id));
  for (const expected of expectedOrders) {
    const order = orders.find(o => o.id === expected.id);
    assert.deepEqual(amounts(order), amounts(expected), `Stored order #${expected.id}`);
    assert.deepEqual(amounts(pricing.computeTotals(order.items, order.coupon)),
      amounts(expected), `Checkout order #${expected.id}`);
  }
});

function assertInvoiceMatches(t, order, expected) {
  const actual = {
    calculated: amounts(invoice.computeInvoiceFigures(order)),
    printed: renderedAmounts(order)
  };
  t.diagnostic(JSON.stringify({ id: order.id, expected, observed: actual }));
  assert.deepEqual(actual, { calculated: expected, printed: expected },
    'Invoice calculation and printable amounts must equal original checkout amounts');
}

for (const expected of expectedOrders) {
  test(`order #${expected.id}: printable GST, discount and total match original checkout`, t => {
    const order = structuredClone(orders.find(o => o.id === expected.id));
    assert.ok(order, `Fixture #${expected.id} exists`);
    assertInvoiceMatches(t, order, amounts(expected));
  });
}

function line(hsn, price = 100, id = 1) {
  return { id, sku: 'REGRESSION', name: 'Isolated regression item', hsn, price, qty: 1 };
}

// Synthetic fixtures are saved as checkout would save them. Verify the independent
// expected amounts before testing invoices, so a checkout/setup error is distinct.
function checkoutOrder(items, coupon, expected) {
  const checkout = pricing.computeTotals(items, coupon);
  assert.deepEqual(amounts(checkout), expected, 'Synthetic checkout control');
  return { id: 'synthetic', date: '01/01/2022', items, coupon, ...amounts(checkout) };
}

for (const [hsn, rate] of [['1006', 5], ['0405', 12], ['0902', 18]]) {
  test(`GST slab ${rate}%: invoice uses HSN instead of blanket default`, t => {
    const expected = { subtotal: 100, discount: 0, tax: rate, total: 100 + rate };
    const order = checkoutOrder([line(hsn)], '', expected);
    assertInvoiceMatches(t, order, expected);
    assert.equal(invoice.computeInvoiceFigures(order).rows[0].gstPercent, rate);
  });
}

for (const [coupon, discount, tax, total] of [
  ['SAVE10', 150, 513, 3363],
  ['WELCOME', 100, 522, 3422],
  ['WHOLESALE15', 400, 468, 3068]
]) {
  test(`${coupon}: invoice honors checkout discount cap and post-discount GST`, t => {
    const expected = { subtotal: 3000, discount, tax, total };
    assertInvoiceMatches(t, checkoutOrder([line('0902', 3000)], coupon, expected), expected);
  });
}

test('discount before tax: equal totals must not hide different GST and discount', t => {
  const expected = { subtotal: 100, discount: 5, tax: 17.1, total: 112.1 };
  assertInvoiceMatches(t, checkoutOrder([line('0902')], 'WELCOME', expected), expected);
});

test('mixed 12%/18% slabs: allocate flat discount before taxing each line', t => {
  const expected = { subtotal: 400, discount: 50, tax: 49.35, total: 399.35 };
  const items = [line('0405', 260), line('0902', 140, 2)];
  assertInvoiceMatches(t, checkoutOrder(items, 'FLAT50', expected), expected);
});

test('rounding: invoice sums per-line rounded GST like checkout', t => {
  const expected = { subtotal: 0.09, discount: 0, tax: 0.03, total: 0.12 };
  const items = [1, 2, 3].map(id => line('0902', 0.03, id));
  assertInvoiceMatches(t, checkoutOrder(items, '', expected), expected);
});

test('rounding: invoice preserves cart discount despite line allocation residuals', t => {
  const expected = { subtotal: 0.3, discount: 0.02, tax: 0, total: 0.28 };
  const items = [1, 2, 3].map(id => line('1006', 0.1, id));
  assertInvoiceMatches(t, checkoutOrder(items, 'WELCOME', expected), expected);
});
