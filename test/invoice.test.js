'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compare(order, expectedInvoice) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(invoiceFigures, expectedInvoice);
  return { invoiceFigures, checkoutFigures };
}

test('CURRENT BEHAVIOUR: order #1001 mixed 5% and 12% lines without coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 640, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: 12, price: 500, qty: 1 }
    ]
  };
  const { checkoutFigures } = compare(order, {
    subtotal: 1140,
    discount: 0,
    tax: 92,
    cgst: 46,
    sgst: 46,
    total: 1232,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 60 }
    ]
  });
  assert.equal(checkoutFigures.total, 1232);
});

test('CURRENT BEHAVIOUR: order #1002 SAVE10 discount is applied before invoice GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 1000, qty: 1 }]
  };
  const { checkoutFigures } = compare(order, {
    subtotal: 1000,
    discount: 100,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945,
    rows: [{ name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 1000, gstPercent: 5, line: 1000, lineTax: 45 }]
  });
  assert.deepEqual(
    { subtotal: checkoutFigures.subtotal, discount: checkoutFigures.discount, tax: checkoutFigures.tax, total: checkoutFigures.total },
    { subtotal: 1000, discount: 100, tax: 45, total: 945 }
  );
});

test('CURRENT BEHAVIOUR: order #1004 SAVE10 invoice discount uses the checkout ₹150 cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 2240, qty: 1 }]
  };
  const { checkoutFigures } = compare(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [{ name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
  assert.deepEqual(
    { discount: checkoutFigures.discount, tax: checkoutFigures.tax, total: checkoutFigures.total },
    { discount: 150, tax: 104.5, total: 2194.5 }
  );
});

test('CURRENT BEHAVIOUR: order #1008 all 18% lines without coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA', hsn: '0902', gstRate: 18, price: 500, qty: 2 },
      { name: 'Coffee', sku: 'COFFEE', hsn: '0901', gstRate: 18, price: 250, qty: 1 }
    ]
  };
  const { checkoutFigures } = compare(order, {
    subtotal: 1250,
    discount: 0,
    tax: 225,
    cgst: 112.5,
    sgst: 112.5,
    total: 1475,
    rows: [
      { name: 'Tea', sku: 'TEA', hsn: '0902', qty: 2, price: 500, gstPercent: 18, line: 1000, lineTax: 180 },
      { name: 'Coffee', sku: 'COFFEE', hsn: '0901', qty: 1, price: 250, gstPercent: 18, line: 250, lineTax: 45 }
    ]
  });
  assert.equal(checkoutFigures.total, 1475);
});

test('INVOICE MATCHES CHECKOUT: HSN GST and capped pre-tax coupon discount', () => {
  const orders = [
    {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 640, qty: 1 },
        { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: 12, price: 500, qty: 1 }
      ]
    },
    {
      id: 1002,
      coupon: 'SAVE10',
      items: [{ name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 1000, qty: 1 }]
    },
    {
      id: 1004,
      coupon: 'SAVE10',
      items: [{ name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 2240, qty: 1 }]
    },
    {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'TEA', hsn: '0902', gstRate: 18, price: 500, qty: 2 },
        { name: 'Coffee', sku: 'COFFEE', hsn: '0901', gstRate: 18, price: 250, qty: 1 }
      ]
    }
  ];

  for (const order of orders) {
    const actual = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      {
        subtotal: actual.subtotal,
        discount: actual.discount,
        tax: actual.tax,
        cgst: actual.cgst,
        sgst: actual.sgst,
        total: actual.total,
        lines: actual.rows.map((row) => ({ gstPercent: row.gstPercent, tax: row.lineTax }))
      },
      {
        subtotal: billed.subtotal,
        discount: billed.discount,
        tax: billed.tax,
        cgst: billed.cgst,
        sgst: billed.sgst,
        total: billed.total,
        lines: billed.lines.map((line) => ({ gstPercent: line.gstPercent, tax: line.tax }))
      },
      `invoice should match checkout for order #${order.id}`
    );
  }
});
