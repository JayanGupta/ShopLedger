'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn) {
  return { name, sku: name.toUpperCase().replace(/\s+/g, '-'), price, qty, hsn, gstRate: undefined };
}

function order(id, items, coupon = '') {
  return { id, date: '15/03/2022', customer: 'Test Customer', paymentMode: 'cash', status: 'completed', items, coupon };
}

function invoiceSummary(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total,
    rows: result.rows.map(({ hsn, qty, price, gstPercent, line, lineTax }) => ({ hsn, qty, price, gstPercent, line, lineTax }))
  };
}

test('FIXED BEHAVIOUR: #1001 mixed 5% and 12% HSN lines use their HSN slabs', () => {
  const items = [line('Rice', 200, 1, '1006'), line('Ghee', 450, 1, '0405')];
  const o = order(1001, items);
  const actual = invoice.computeInvoiceFigures(o);
  const billed = pricing.computeTotals(items, o.coupon);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 650, discount: 0, tax: 64, cgst: 32, sgst: 32, total: 714,
    rows: [
      { hsn: '1006', qty: 1, price: 200, gstPercent: 5, line: 200, lineTax: 10 },
      { hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  });
  assert.deepEqual({ subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 650, discount: 0, tax: 64, total: 714 });
});

test('FIXED BEHAVIOUR: #1002 SAVE10 discounts subtotal before GST', () => {
  const items = [line('Packaged Tea', 600, 1, '0902')];
  const o = order(1002, items, 'SAVE10');
  const actual = invoice.computeInvoiceFigures(o);
  const billed = pricing.computeTotals(items, o.coupon);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2,
    rows: [{ hsn: '0902', qty: 1, price: 600, gstPercent: 18, line: 600, lineTax: 97.2 }]
  });
  assert.deepEqual({ subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 600, discount: 60, tax: 97.2, total: 637.2 });
});

test('FIXED BEHAVIOUR: #1004 SAVE10 applies the checkout 150 cap before GST', () => {
  const items = [line('Rice', 2240, 1, '1006')];
  const o = order(1004, items, 'SAVE10');
  const actual = invoice.computeInvoiceFigures(o);
  const billed = pricing.computeTotals(items, o.coupon);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [{ hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
  assert.deepEqual({ subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('FIXED BEHAVIOUR: #1008 all-18% no-coupon lines match checkout totals', () => {
  const items = [line('Packaged Tea', 140, 1, '0902'), line('Sherbet', 180, 2, '2106')];
  const o = order(1008, items);
  const actual = invoice.computeInvoiceFigures(o);
  const billed = pricing.computeTotals(items, o.coupon);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [
      { hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.deepEqual({ subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('Invoice matches checkout HSN GST and capped pre-tax discount for #1004', () => {
  const items = [line('Rice', 2240, 1, '1006')];
  const o = order(1004, items, 'SAVE10');
  const actual = invoice.computeInvoiceFigures(o);
  const billed = pricing.computeTotals(items, o.coupon);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total,
    rows: [{ hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
});
