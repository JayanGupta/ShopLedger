'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// All fixtures are in-memory. data/db.json is never read or written.

function line(fields) {
  return Object.assign({ id: 0, sku: 'SKU', name: 'Item', hsn: '', price: 0, qty: 1 }, fields);
}

function order(id, items, coupon, total) {
  return {
    id: id,
    date: '15/03/2022',
    customer: 'Test Customer',
    customerId: null,
    paymentMode: 'cash',
    status: 'completed',
    items: items,
    coupon: coupon || '',
    total: total
  };
}

function figures(t) {
  return {
    subtotal: t.subtotal,
    discount: t.discount,
    taxable: t.taxable,
    tax: t.tax,
    cgst: t.cgst,
    sgst: t.sgst,
    total: t.total
  };
}

function eqMoney(actual, expected, label) {
  const a = Number(Number(actual).toFixed(2));
  const b = Number(Number(expected).toFixed(2));
  assert.equal(a, b, label || a + ' != ' + b);
}

// Order #1001: tea at 18% + dal at 5%, no coupon.

const ITEMS_1001 = [
  line({ id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 }),
  line({ id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 })
];

// Order #1002: rice + sunflower oil, SAVE10 (10%, cap ₹150).

const ITEMS_1002 = [
  line({ id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 }),
  line({ id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 })
];

// Order #1004: groundnut oil, SAVE10 where the ₹150 cap applies.

const ITEMS_1004 = [
  line({ id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 })
];

// Order #1007: ghee at 12% + sunflower oil at 5%, no coupon.

const ITEMS_1007 = [
  line({ id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 450, qty: 2 }),
  line({ id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 })
];

// Order #1008: everything at 18%, no coupon (the one order that always matched).

const ITEMS_1008 = [
  line({ id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 }),
  line({ id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 })
];

test('invoice: #1001 uses HSN 18% + 5% slabs, not the 18% default', () => {
  const items = ITEMS_1001;
  const inv = invoice.computeInvoiceFigures({ items: items, coupon: '' });
  const checkout = pricing.computeTotals(items, '');

  assert.deepEqual(figures(inv), figures(checkout));
  eqMoney(inv.subtotal, 610);
  eqMoney(inv.tax, 66.9);
  eqMoney(inv.total, 676.9);
  assert.deepEqual(inv.rows.map((r) => r.gstPercent), [18, 5]);
  eqMoney(inv.rows[0].lineTax, 50.4);
  eqMoney(inv.rows[1].lineTax, 16.5);
});

test('invoice: #1002 applies SAVE10 to the subtotal before tax (₹963.90, not ₹1,083.24)', () => {
  const items = ITEMS_1002;
  const inv = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  const checkout = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(figures(inv), figures(checkout));
  eqMoney(inv.subtotal, 1020);
  eqMoney(inv.discount, 102);
  eqMoney(inv.tax, 45.9);
  eqMoney(inv.total, 963.9);
  assert.deepEqual(inv.rows.map((r) => r.gstPercent), [5, 5]);
  eqMoney(inv.rows[0].lineDiscount, 64);
  eqMoney(inv.rows[1].lineDiscount, 38);
});

test('invoice: #1004 respects the ₹150 SAVE10 discount cap', () => {
  const items = ITEMS_1004;
  const inv = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  const checkout = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(figures(inv), figures(checkout));
  eqMoney(inv.subtotal, 2240);
  eqMoney(inv.discount, 150);
  eqMoney(inv.tax, 104.5);
  eqMoney(inv.total, 2194.5);
});

test('invoice: #1007 uses the 12% ghee slab and the 5% oil slab', () => {
  const items = ITEMS_1007;
  const inv = invoice.computeInvoiceFigures({ items: items, coupon: '' });
  const checkout = pricing.computeTotals(items, '');

  assert.deepEqual(figures(inv), figures(checkout));
  eqMoney(inv.tax, 127);
  eqMoney(inv.total, 1407);
  assert.deepEqual(inv.rows.map((r) => r.gstPercent), [12, 5]);
  eqMoney(inv.rows[0].lineTax, 108);
  eqMoney(inv.rows[1].lineTax, 19);
});

test('invoice: #1008 (all 18%) still matches checkout exactly', () => {
  const items = ITEMS_1008;
  const inv = invoice.computeInvoiceFigures({ items: items, coupon: '' });
  const checkout = pricing.computeTotals(items, '');

  assert.deepEqual(figures(inv), figures(checkout));
  eqMoney(inv.tax, 90);
  eqMoney(inv.total, 590);
  assert.deepEqual(inv.rows.map((r) => r.gstPercent), [18, 18]);
});

test('invoice: inactive or unknown coupons do not reduce the total', () => {
  const items = ITEMS_1002;
  const expired = invoice.computeInvoiceFigures({ items: items, coupon: 'DIWALI20' });
  const unknown = invoice.computeInvoiceFigures({ items: items, coupon: 'NOPE' });

  eqMoney(expired.discount, 0);
  eqMoney(unknown.discount, 0);
  eqMoney(expired.total, pricing.computeTotals(items, '').total);
});

test('invoice: printable HTML shows the checkout total and no mismatch banner', () => {
  const items = ITEMS_1002;
  const o = order(1002, items, 'SAVE10', 963.9);
  o.date = '05/01/2022';
  o.customer = 'Anil Kulkarni';

  const html = invoice.render(o);

  assert.match(html, /963\.90/);
  assert.match(html, /SAVE10/);
  assert.doesNotMatch(html, /Reconciliation Notice/);
});
