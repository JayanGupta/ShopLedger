'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const config = require('../config');

function order(items, coupon = '') {
  return { items, coupon };
}

function renderableOrder(items, coupon = '') {
  return {
    id: 1201,
    date: '2026-12-26',
    status: 'completed',
    customer: 'In-memory Test Customer',
    paymentMode: 'cash',
    total: pricing.computeTotals(items, coupon).total,
    items,
    coupon
  };
}

test('REGRESSION: uses the HSN GST slab below 18% without a coupon', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 1000, qty: 1 }
  ];

  const figures = invoice.computeInvoiceFigures(order(items));

  assert.equal(figures.tax, 50);
  assert.equal(figures.total, 1050);
  assert.equal(figures.rows[0].gstPercent, 5);
});

test('REGRESSION: applies a percentage coupon before GST', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 1000, qty: 1 }
  ];

  const figures = invoice.computeInvoiceFigures(order(items, 'SAVE10'));

  assert.equal(figures.discount, 100);
  assert.equal(figures.tax, 45);
  assert.equal(figures.total, 945);
});

test('REGRESSION: applies a flat coupon before GST', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 1000, qty: 1 }
  ];

  const figures = invoice.computeInvoiceFigures(order(items, 'FLAT50'));

  assert.equal(figures.discount, 50);
  assert.equal(figures.tax, 47.5);
  assert.equal(figures.total, 997.5);
});

test('REGRESSION: calculates multiple invoice lines using their different HSN rates', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 2 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 100, qty: 1 }
  ];

  const figures = invoice.computeInvoiceFigures(order(items));

  assert.deepEqual(figures.rows.map((row) => row.gstPercent), [5, 12]);
  assert.deepEqual(figures.rows.map((row) => row.lineTax), [10, 12]);
  assert.equal(figures.tax, 22);
  assert.equal(figures.total, 322);
});

test('REGRESSION: invoice figures match pricing totals for the same items and coupon', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 600, qty: 1 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 400, qty: 1 }
  ];
  const coupon = 'SAVE10';
  const expected = pricing.computeTotals(items, coupon);
  const actual = invoice.computeInvoiceFigures(order(items, coupon));

  assert.equal(actual.subtotal, expected.subtotal);
  assert.equal(actual.discount, expected.discount);
  assert.equal(actual.tax, expected.tax);
  assert.equal(actual.cgst, expected.cgst);
  assert.equal(actual.sgst, expected.sgst);
  assert.equal(actual.total, expected.total);
});

test('REGRESSION: rounds invoice monetary amounts to cents', () => {
  const items = [
    { id: 1, name: 'Small item', hsn: '1006', gstRate: 5, price: 0.1, qty: 1 }
  ];

  const figures = invoice.computeInvoiceFigures(order(items));

  assert.equal(figures.rows[0].lineTax, 0.01);
  assert.equal(figures.tax, 0.01);
  assert.equal(figures.total, 0.11);
});

test('REGRESSION: render produces branded invoice HTML and totals for a valid order', () => {
  const items = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 1000, qty: 1 }
  ];

  const html = invoice.render(renderableOrder(items, 'SAVE10'));

  assert.ok(html.includes(config.shop.name.replace(/&/g, '&amp;')));
  assert.match(html, /INV-1201/);
  assert.match(html, /Gross Subtotal/);
  assert.match(html, /Coupon Discount \(SAVE10\)/);
  assert.match(html, /CGST \+ SGST \(Total GST\)/);
  assert.match(html, /Invoice Total/);
  assert.match(html, /₹945\.00/);
});

test('REGRESSION: render supports an order without a coupon', () => {
  const items = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 1000, qty: 1 }
  ];

  const html = invoice.render(renderableOrder(items));

  assert.match(html, /Promo Applied:<\/strong><br>None/);
  assert.doesNotMatch(html, /Coupon Discount/);
  assert.match(html, /Invoice Total/);
  assert.match(html, /₹1,?050\.00/);
});

test('REGRESSION: render supports an empty item list', () => {
  const html = invoice.render(renderableOrder([]));

  assert.match(html, /INV-1201/);
  assert.match(html, /Gross Subtotal/);
  assert.match(html, /Invoice Total/);
  assert.match(html, /₹0\.00/);
});
