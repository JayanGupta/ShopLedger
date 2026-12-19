const { test } = require('node:test');
const assert = require('node:assert/strict');
const seededDb = require('../data/db.json');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

// Clone the fixtures so these tests cannot mutate the checked-in database data.
const orders = structuredClone(seededDb.orders);
const byId = (id) => orders.find((order) => order.id === id);

test('all eight seeded orders retain their independently recorded checkout totals', () => {
  const expected = [
    { id: 1001, subtotal: 610, discount: 0, tax: 66.90, total: 676.90 },
    { id: 1002, subtotal: 1020, discount: 102, tax: 45.90, total: 963.90 },
    { id: 1003, subtotal: 400, discount: 50, tax: 49.35, total: 399.35 },
    { id: 1004, subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50 },
    { id: 1005, subtotal: 1000, discount: 50, tax: 91.96, total: 1041.96 },
    { id: 1006, subtotal: 1210, discount: 60.50, tax: 155.61, total: 1305.11 },
    { id: 1007, subtotal: 1280, discount: 0, tax: 127, total: 1407 },
    { id: 1008, subtotal: 500, discount: 0, tax: 90, total: 590 }
  ];

  for (const want of expected) {
    const order = byId(want.id);
    const actual = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, total: actual.total },
      { subtotal: want.subtotal, discount: want.discount, tax: want.tax, total: want.total },
      `checkout figures for order #${want.id}`
    );
  }
});

test('checkout resolves the seeded HSN GST rates independently of invoice output', () => {
  const expectedRatesByOrder = {
    1001: [18, 5], 1002: [5, 5], 1003: [12, 18], 1004: [5],
    1005: [5, 18], 1006: [12, 18], 1007: [12, 5], 1008: [18, 18]
  };
  for (const [id, rates] of Object.entries(expectedRatesByOrder)) {
    assert.deepEqual(
      pricing.computeTotals(byId(Number(id)).items, byId(Number(id)).coupon).lines.map((line) => line.gstPercent),
      rates,
      `GST rates for order #${id}`
    );
  }
});

test('coupon discounts honor thresholds, percent caps, flat amounts, and checkout rounding', () => {
  assert.equal(pricing.computeTotals(byId(1002).items, 'SAVE10').discount, 102);
  assert.equal(pricing.computeTotals(byId(1004).items, 'SAVE10').discount, 150);
  assert.equal(pricing.computeTotals(byId(1003).items, 'FLAT50').discount, 50);
  assert.equal(pricing.computeTotals(byId(1005).items, 'FLAT50').discount, 50);
  assert.equal(pricing.computeTotals(byId(1006).items, 'WELCOME').discount, 60.50);
  assert.equal(pricing.computeTotals(byId(1001).items, 'SAVE10').discount, 61);

  const rounded = pricing.computeTotals([
    { name: 'fractional line A', hsn: '0405', price: 0.05, qty: 1 },
    { name: 'fractional line B', hsn: '0405', price: 0.05, qty: 1 }
  ], '');
  assert.equal(rounded.tax, 0.02);
  assert.equal(rounded.total, 0.12);
});

test('invoice regression: order #1002 total and GST equal the checkout record', () => {
  const figures = invoice.computeInvoiceFigures(byId(1002));
  assert.equal(figures.total, 963.90);
  assert.equal(figures.tax, 45.90);
});

test('invoice regression: order #1004 applies the SAVE10 discount cap', () => {
  assert.equal(invoice.computeInvoiceFigures(byId(1004)).discount, 150);
});

test('invoice regression: order #1008 continues to match its ledger figures', () => {
  const order = byId(1008);
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.tax, 90);
  assert.equal(figures.total, 590);
  assert.equal(figures.total, order.total);
});

test('invoice figures reconcile with all eight seeded ledger orders', () => {
  for (const order of orders) {
    const figures = invoice.computeInvoiceFigures(order);
    assert.equal(figures.subtotal, order.subtotal, `subtotal for #${order.id}`);
    assert.equal(figures.discount, order.discount, `discount for #${order.id}`);
    assert.equal(figures.tax, order.tax, `GST for #${order.id}`);
    assert.equal(figures.total, order.total, `total for #${order.id}`);
  }
});
