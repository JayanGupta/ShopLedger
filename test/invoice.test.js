'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty, gstRate) {
  return { name, sku, hsn, price, qty, gstRate };
}

function assertFigures(order, expected) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(invoiceFigures, expected.invoice);
  assert.deepEqual(
    {
      subtotal: pricingFigures.subtotal,
      discount: pricingFigures.discount,
      tax: pricingFigures.tax,
      total: pricingFigures.total,
      lines: pricingFigures.lines.map(({ gstPercent, tax }) => ({ gstPercent, tax }))
    },
    expected.pricing
  );
}

test('CURRENT BEHAVIOUR: #1001-style mixed 5% and 12% order without coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      line('Item at 5%', 'ITEM-5', '1006', 140, 2, 5),
      line('Item at 12%', 'ITEM-12', '0405', 165, 2, 12)
    ]
  };

  assertFigures(order, {
    invoice: {
      subtotal: 610,
      discount: 0,
      tax: 53.6,
      cgst: 26.8,
      sgst: 26.8,
      total: 663.6,
      rows: [
        { name: 'Item at 5%', sku: 'ITEM-5', hsn: '1006', qty: 2, price: 140, gstPercent: 5, line: 280, lineTax: 14 },
        { name: 'Item at 12%', sku: 'ITEM-12', hsn: '0405', qty: 2, price: 165, gstPercent: 12, line: 330, lineTax: 39.6 }
      ]
    },
    pricing: {
      subtotal: 610,
      discount: 0,
      tax: 53.6,
      total: 663.6,
      lines: [{ gstPercent: 5, tax: 14 }, { gstPercent: 12, tax: 39.6 }]
    }
  });
});

test('CURRENT BEHAVIOUR: #1002-style SAVE10 discount matches checkout before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Rice', 'GRN-001', '1006', 640, 1, 5),
      line('Sunflower Oil', 'OIL-001', '1512', 190, 2, 5)
    ]
  };

  assertFigures(order, {
    invoice: {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      cgst: 22.95,
      sgst: 22.95,
      total: 963.9,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    },
    pricing: {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      total: 963.9,
      lines: [{ gstPercent: 5, tax: 28.8 }, { gstPercent: 5, tax: 17.1 }]
    }
  });
});

test('CURRENT BEHAVIOUR: #1004-style SAVE10 uses its cap before GST', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [line('Groundnut Oil', 'OIL-002', '1508', 1120, 2, 5)]
  };

  assertFigures(order, {
    invoice: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rows: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    pricing: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      total: 2194.5,
      lines: [{ gstPercent: 5, tax: 104.5 }]
    }
  });
});

test('CURRENT BEHAVIOUR: #1008-style all-18% order without coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      line('Masala Chai', 'BEV-001', '0902', 140, 1, 18),
      line('Kokum Sherbet', 'BEV-003', '2106', 180, 2, 18)
    ]
  };

  assertFigures(order, {
    invoice: {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rows: [
        { name: 'Masala Chai', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
        { name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    },
    pricing: {
      subtotal: 500,
      discount: 0,
      tax: 90,
      total: 590,
      lines: [{ gstPercent: 18, tax: 25.2 }, { gstPercent: 18, tax: 64.8 }]
    }
  });
});

test('CURRENT BEHAVIOUR: invoice uses the HSN slab and capped coupon before GST', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ]
  };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepEqual(
    { subtotal: invoiceFigures.subtotal, discount: invoiceFigures.discount, tax: invoiceFigures.tax, total: invoiceFigures.total },
    { subtotal: pricingFigures.subtotal, discount: pricingFigures.discount, tax: pricingFigures.tax, total: pricingFigures.total }
  );
});
