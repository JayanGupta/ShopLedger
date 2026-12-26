'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function items(lines) {
  return lines.map((line, index) => ({
    id: index + 1,
    name: line.name,
    sku: line.sku,
    hsn: line.hsn,
    price: line.price,
    qty: line.qty
  }));
}

function getFigures(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon || '')
  };
}

function invoiceSummary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    rows: figures.rows.map(row => ({
      hsn: row.hsn,
      gstPercent: row.gstPercent,
      line: row.line,
      lineTax: row.lineTax
    }))
  };
}

function checkoutSummary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lines: figures.lines.map(line => ({
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      gross: line.gross,
      discount: line.discount,
      taxable: line.taxable,
      tax: line.tax
    }))
  };
}

function totals(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    gst: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

function compareTotals(invoiceFigures, checkoutFigures) {
  return {
    invoice: totals(invoiceFigures),
    checkout: totals(checkoutFigures)
  };
}

test('FIXED BEHAVIOUR: order #1001 invoice uses mixed 5% and 12% GST slabs', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 200, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 200, qty: 1 }
    ])
  };
  const { invoice: actual, checkout } = getFigures(order);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 400,
    discount: 0,
    tax: 34,
    cgst: 17,
    sgst: 17,
    total: 434,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 200, lineTax: 10 },
      { hsn: '0405', gstPercent: 12, line: 200, lineTax: 24 }
    ]
  });
  assert.deepEqual(checkoutSummary(checkout), {
    subtotal: 400,
    discount: 0,
    tax: 34,
    cgst: 17,
    sgst: 17,
    total: 434,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 200, discount: 0, taxable: 200, tax: 10 },
      { hsn: '0405', gstPercent: 12, gross: 200, discount: 0, taxable: 200, tax: 24 }
    ]
  });
  const compared = compareTotals(actual, checkout);
  assert.deepEqual(compared, {
    invoice: { subtotal: 400, discount: 0, gst: 34, cgst: 17, sgst: 17, total: 434 },
    checkout: { subtotal: 400, discount: 0, gst: 34, cgst: 17, sgst: 17, total: 434 }
  });
  assert.deepEqual(compared.invoice, compared.checkout);
});

test('FIXED BEHAVIOUR: order #1002 SAVE10 discounts subtotal before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 600, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 400, qty: 1 }
    ])
  };
  const { invoice: actual, checkout } = getFigures(order);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 1000,
    discount: 100,
    tax: 70.2,
    cgst: 35.1,
    sgst: 35.1,
    total: 970.2,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 600, lineTax: 27 },
      { hsn: '0405', gstPercent: 12, line: 400, lineTax: 43.2 }
    ]
  });
  assert.deepEqual(checkoutSummary(checkout), {
    subtotal: 1000,
    discount: 100,
    tax: 70.2,
    cgst: 35.1,
    sgst: 35.1,
    total: 970.2,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 600, discount: 60, taxable: 540, tax: 27 },
      { hsn: '0405', gstPercent: 12, gross: 400, discount: 40, taxable: 360, tax: 43.2 }
    ]
  });
  const compared = compareTotals(actual, checkout);
  assert.deepEqual(compared, {
    invoice: { subtotal: 1000, discount: 100, gst: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2 },
    checkout: { subtotal: 1000, discount: 100, gst: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2 }
  });
  assert.deepEqual(compared.invoice, compared.checkout);
});

test('FIXED BEHAVIOUR: order #1004 SAVE10 invoice applies the ₹150 discount cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 1120, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 1120, qty: 1 }
    ])
  };
  const { invoice: actual, checkout } = getFigures(order);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    cgst: 88.83,
    sgst: 88.82,
    total: 2267.65,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 1120, lineTax: 52.25 },
      { hsn: '0405', gstPercent: 12, line: 1120, lineTax: 125.4 }
    ]
  });
  assert.deepEqual(checkoutSummary(checkout), {
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    cgst: 88.83,
    sgst: 88.82,
    total: 2267.65,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 1120, discount: 75, taxable: 1045, tax: 52.25 },
      { hsn: '0405', gstPercent: 12, gross: 1120, discount: 75, taxable: 1045, tax: 125.4 }
    ]
  });
  const compared = compareTotals(actual, checkout);
  assert.deepEqual(compared, {
    invoice: { subtotal: 2240, discount: 150, gst: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65 },
    checkout: { subtotal: 2240, discount: 150, gst: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65 }
  });
  assert.deepEqual(compared.invoice, compared.checkout);
});

test('CURRENT BEHAVIOUR: order #1008 18% GST invoice matches checkout totals', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: items([
      { name: 'Tea', sku: 'TEA', hsn: '0902', price: 300, qty: 2 }
    ])
  };
  const { invoice: actual, checkout } = getFigures(order);

  assert.deepEqual(invoiceSummary(actual), {
    subtotal: 600,
    discount: 0,
    tax: 108,
    cgst: 54,
    sgst: 54,
    total: 708,
    rows: [{ hsn: '0902', gstPercent: 18, line: 600, lineTax: 108 }]
  });
  assert.deepEqual(checkoutSummary(checkout), {
    subtotal: 600,
    discount: 0,
    tax: 108,
    cgst: 54,
    sgst: 54,
    total: 708,
    lines: [{ hsn: '0902', gstPercent: 18, gross: 600, discount: 0, taxable: 600, tax: 108 }]
  });
  const compared = compareTotals(actual, checkout);
  assert.deepEqual(compared, {
    invoice: { subtotal: 600, discount: 0, gst: 108, cgst: 54, sgst: 54, total: 708 },
    checkout: { subtotal: 600, discount: 0, gst: 108, cgst: 54, sgst: 54, total: 708 }
  });
  assert.deepEqual(compared.invoice, compared.checkout);
});

function assertInvoiceMatchesCheckout(order) {
  const actual = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon || '');

  assert.deepEqual(totals(actual), {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    gst: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total
  });
  assert.deepEqual(actual.rows.map(row => ({
    hsn: row.hsn,
    gstPercent: row.gstPercent,
    line: row.line,
    lineTax: row.lineTax
  })), checkout.lines.map(line => ({
    hsn: line.hsn || '-',
    gstPercent: line.gstPercent,
    line: line.gross,
    lineTax: line.tax
  })));
}

test('CORRECT BEHAVIOUR: order #1001 invoice matches mixed-slab checkout totals and lines', () => {
  assertInvoiceMatchesCheckout({
    id: 1001,
    coupon: '',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 200, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 200, qty: 1 }
    ])
  });
});

test('CORRECT BEHAVIOUR: order #1002 invoice applies SAVE10 before GST', () => {
  assertInvoiceMatchesCheckout({
    id: 1002,
    coupon: 'SAVE10',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 600, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 400, qty: 1 }
    ])
  });
});

test('CORRECT BEHAVIOUR: order #1004 invoice applies the ₹150 SAVE10 cap before GST', () => {
  assertInvoiceMatchesCheckout({
    id: 1004,
    coupon: 'SAVE10',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 1120, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 1120, qty: 1 }
    ])
  });
});

test('CORRECT BEHAVIOUR: order #1008 18% invoice remains equal to checkout', () => {
  assertInvoiceMatchesCheckout({
    id: 1008,
    coupon: '',
    items: items([
      { name: 'Tea', sku: 'TEA', hsn: '0902', price: 300, qty: 2 }
    ])
  });
});

test('EDGE CASE: empty invoice returns zero totals and no rows', () => {
  const actual = invoice.computeInvoiceFigures({ id: 2001, items: [] });

  assert.deepEqual(actual, {
    subtotal: 0,
    discount: 0,
    tax: 0,
    cgst: 0,
    sgst: 0,
    total: 0,
    rows: []
  });
  assert.deepEqual(totals(actual), totals(pricing.computeTotals([], '')));
  assert.deepEqual(invoice.computeInvoiceFigures({ id: 2002 }), actual);
});

test('EDGE CASE: invalid coupon produces the same no-discount totals as checkout', () => {
  assertInvoiceMatchesCheckout({
    id: 2003,
    coupon: 'NOT-A-COUPON',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 600, qty: 1 }
    ])
  });
  assert.equal(pricing.computeTotals(items([
    { name: 'Rice', sku: 'RICE', hsn: '1006', price: 600, qty: 1 }
  ]), 'NOT-A-COUPON').discount, 0);
});

test('EDGE CASE: SAVE10 below its ₹500 minimum gives no discount', () => {
  const order = {
    id: 2004,
    coupon: 'SAVE10',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 499.99, qty: 1 }
    ])
  };
  const actual = invoice.computeInvoiceFigures(order);

  assertInvoiceMatchesCheckout(order);
  assert.equal(actual.subtotal, 499.99);
  assert.equal(actual.discount, 0);
});

test('EDGE CASE: SAVE10 at exactly its ₹150 cap matches checkout', () => {
  const order = {
    id: 2005,
    coupon: 'SAVE10',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 1000, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 500, qty: 1 }
    ])
  };
  const actual = invoice.computeInvoiceFigures(order);

  assertInvoiceMatchesCheckout(order);
  assert.equal(actual.discount, 150);
  assert.equal(actual.tax, 99);
  assert.equal(actual.total, 1449);
});

test('EDGE CASE: three GST slabs preserve item and tax row order', () => {
  const order = {
    id: 2006,
    coupon: '',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 100, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 100, qty: 1 },
      { name: 'Tea', sku: 'TEA', hsn: '0902', price: 100, qty: 1 }
    ])
  };
  const actual = invoice.computeInvoiceFigures(order);

  assertInvoiceMatchesCheckout(order);
  assert.deepEqual(actual.rows.map(row => row.hsn), ['1006', '0405', '0902']);
  assert.deepEqual(actual.rows.map(row => row.gstPercent), [5, 12, 18]);
  assert.deepEqual(actual.rows.map(row => row.lineTax), [5, 12, 18]);
});

test('EDGE CASE: decimal prices and quantities use checkout line rounding', () => {
  const order = {
    id: 2007,
    coupon: '',
    items: items([
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 10.25, qty: 1.5 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 9.99, qty: 2.5 },
      { name: 'Tea', sku: 'TEA', hsn: '0902', price: 19.95, qty: 1 }
    ])
  };
  const actual = invoice.computeInvoiceFigures(order);

  assertInvoiceMatchesCheckout(order);
  assert.equal(actual.subtotal, 60.3);
  assert.deepEqual(actual.rows.map(row => row.line), [15.38, 24.98, 19.95]);
  assert.deepEqual(actual.rows.map(row => row.lineTax), [0.77, 3, 3.59]);
  assert.equal(actual.tax, 7.36);
  assert.equal(actual.total, 67.66);
});

test('EDGE CASE: missing and unusual optional item fields retain safe invoice defaults', () => {
  const order = {
    id: 2008,
    coupon: '',
    items: [
      { price: 100, qty: 1 },
      { name: null, sku: '', hsn: '9999', gstRate: 0.12, price: 50, qty: 2 }
    ]
  };
  const actual = invoice.computeInvoiceFigures(order);

  assertInvoiceMatchesCheckout(order);
  assert.deepEqual(actual.rows, [
    {
      name: undefined,
      sku: '-',
      hsn: '-',
      qty: 1,
      price: 100,
      gstPercent: 18,
      line: 100,
      lineTax: 18
    },
    {
      name: null,
      sku: '-',
      hsn: '9999',
      qty: 2,
      price: 50,
      gstPercent: 12,
      line: 100,
      lineTax: 12
    }
  ]);
  assert.deepEqual(Object.keys(actual).sort(), [
    'cgst', 'discount', 'rows', 'sgst', 'subtotal', 'tax', 'total'
  ]);
  assert.deepEqual(Object.keys(actual.rows[0]).sort(), [
    'gstPercent', 'hsn', 'line', 'lineTax', 'name', 'price', 'qty', 'sku'
  ]);
});
