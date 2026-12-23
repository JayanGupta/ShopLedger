const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../config');
const invoice = require('../lib/invoice');

// Checkout saves HSN and omits gstRate. Use that shape for mixed-slab fixtures
// so the tests exercise HSN rate lookup.
const mixedItems = [
  { id: 1, name: 'Rice', sku: 'RICE', price: 150, qty: 2, hsn: '1006' },
  { id: 2, name: 'Ghee', sku: 'GHEE', price: 200, qty: 1, hsn: '0405' }
];
const tea = { id: 3, name: 'Tea', sku: 'TEA', price: 250, qty: 1, hsn: '0902' };

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function lineTaxes(rows) {
  return rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]);
}

// Use fixed billed amounts so a GST bug shared by checkout and invoicing
// cannot also change the values the tests expect.
function assertSavedInvoice(order, { cgst, sgst, lines }) {
  const { subtotal, discount, tax, total } = order;
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(totals(printed), { subtotal, discount, tax, cgst, sgst, total });
  assert.deepEqual(lineTaxes(printed.rows), lines);
}

test('CURRENT BEHAVIOUR: saved SAVE10 discount applies before 5% and 12% GST', () => {
  assertSavedInvoice({
    items: mixedItems, coupon: 'SAVE10', subtotal: 500, discount: 50, tax: 35.1, total: 485.1
  }, {
    cgst: 17.55, sgst: 17.55, lines: [[5, 13.5], [12, 21.6]]
  });
});

test('CURRENT BEHAVIOUR: saved FLAT50 discount is apportioned across three GST slabs', () => {
  assertSavedInvoice({
    items: [...mixedItems, tea], coupon: 'FLAT50',
    subtotal: 750, discount: 50, tax: 78.4, total: 778.4
  }, {
    cgst: 39.2, sgst: 39.2, lines: [[5, 14], [12, 22.4], [18, 42]]
  });
});

test('CURRENT BEHAVIOUR: saved SAVE10 discount stays capped at ₹150 on ₹2,240', () => {
  assertSavedInvoice({
    items: [
      { ...mixedItems[0], price: 560, qty: 2 },
      { ...mixedItems[1], price: 560, qty: 2 }
    ],
    coupon: 'SAVE10', subtotal: 2240, discount: 150, tax: 177.65, total: 2267.65
  }, {
    cgst: 88.83, sgst: 88.82, lines: [[5, 52.25], [12, 125.4]]
  });
});

test('CURRENT BEHAVIOUR: saved zero discount leaves an 18% line undiscounted', () => {
  assertSavedInvoice({
    items: [tea], coupon: '', subtotal: 250, discount: 0, tax: 45, total: 295
  }, {
    cgst: 22.5, sgst: 22.5, lines: [[18, 45]]
  });
});

test('saved invoice keeps its billed figures when SAVE10 is disabled or deleted', (t) => {
  const order = {
    items: [...mixedItems, tea], coupon: 'SAVE10',
    subtotal: 750, discount: 75, tax: 75.6, total: 750.6
  };
  const expected = {
    cgst: 37.8, sgst: 37.8, lines: [[5, 13.5], [12, 21.6], [18, 40.5]]
  };
  const coupon = config.coupons.SAVE10;
  t.after(() => { config.coupons.SAVE10 = coupon; });

  config.coupons.SAVE10 = { ...coupon, active: false };
  assertSavedInvoice(order, expected);

  delete config.coupons.SAVE10;
  assertSavedInvoice(order, expected);
});

test('invoice uses checkout coupon rules when the order has no saved discount', () => {
  const order = {
    items: mixedItems, coupon: 'SAVE10', subtotal: 500, tax: 35.1, total: 485.1
  };
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(totals(printed), {
    subtotal: 500, discount: 50, tax: 35.1, cgst: 17.55, sgst: 17.55, total: 485.1
  });
  assert.deepEqual(lineTaxes(printed.rows), [[5, 13.5], [12, 21.6]]);
});
