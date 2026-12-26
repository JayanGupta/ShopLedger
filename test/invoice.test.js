const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const mixedSlabs = {
  id: 1001,
  items: [
    { id: 2, sku: 'GRN-002', name: 'Dal', price: 165, qty: 2, hsn: '0713' },
    { id: 6, sku: 'DRY-001', name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
  ],
  coupon: ''
};

const standardCoupon = {
  id: 1002,
  items: [
    { id: 1, sku: 'GRN-001', name: 'Rice', price: 640, qty: 1, hsn: '1006' },
    { id: 4, sku: 'OIL-001', name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
  ],
  coupon: 'SAVE10'
};

const cappedCoupon = {
  id: 1004,
  items: [
    { id: 5, sku: 'OIL-002', name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }
  ],
  coupon: 'SAVE10'
};

const standardRate = {
  id: 1008,
  items: [
    { id: 8, sku: 'BEV-001', name: 'Tea', price: 140, qty: 2, hsn: '0902' },
    { id: 9, sku: 'BEV-002', name: 'Coffee', price: 180, qty: 1, hsn: '0901', gstRate: 18 }
  ],
  coupon: ''
};

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceLines({ rows }) {
  return rows.map(({ gstPercent, line, lineTax }) => [gstPercent, line, lineTax]);
}

test('CURRENT BEHAVIOUR: #1001 invoices the 5% and 12% HSN lines at their checkout rates', () => {
  const billed = pricing.computeTotals(mixedSlabs.items, mixedSlabs.coupon);
  const printed = invoice.computeInvoiceFigures(mixedSlabs);

  assert.deepEqual(amounts(billed), {
    subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5
  });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(invoiceLines(printed), [[5, 330, 16.5], [12, 450, 54]]);
});

test('CURRENT BEHAVIOUR: #1002 invoices SAVE10 before calculating GST', () => {
  const billed = pricing.computeTotals(standardCoupon.items, standardCoupon.coupon);
  const printed = invoice.computeInvoiceFigures(standardCoupon);

  assert.deepEqual(amounts(billed), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(invoiceLines(printed), [[5, 640, 28.8], [5, 380, 17.1]]);
});

test('CURRENT BEHAVIOUR: #1004 invoice applies the SAVE10 cap', () => {
  const billed = pricing.computeTotals(cappedCoupon.items, cappedCoupon.coupon);
  const printed = invoice.computeInvoiceFigures(cappedCoupon);

  assert.deepEqual(amounts(billed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(invoiceLines(printed), [[5, 2240, 104.5]]);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for all 18% lines without a coupon', () => {
  const billed = pricing.computeTotals(standardRate.items, standardRate.coupon);
  const printed = invoice.computeInvoiceFigures(standardRate);

  assert.deepEqual(amounts(billed), {
    subtotal: 460, discount: 0, tax: 82.8, cgst: 41.4, sgst: 41.4, total: 542.8
  });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(invoiceLines(printed), [[18, 280, 50.4], [18, 180, 32.4]]);
});

test('invoice totals and GST lines match checkout across HSN slabs and coupons', () => {
  for (const order of [mixedSlabs, standardCoupon, cappedCoupon, standardRate]) {
    const billed = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);

    assert.deepEqual(amounts(printed), amounts(billed), 'Totals for order #' + order.id);
    assert.deepEqual(invoiceLines(printed), billed.lines.map(line => [
      line.gstPercent, line.gross, line.tax
    ]), 'Line GST for order #' + order.id);
  }
});

test('printable invoice shows the capped discount before GST and the checkout total', () => {
  const billed = pricing.computeTotals(cappedCoupon.items, cappedCoupon.coupon);
  const html = invoice.render({ ...cappedCoupon, total: billed.total });

  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td[^>]*>₹104\.50/);
  assert.ok(html.indexOf('Coupon Discount') < html.indexOf('CGST + SGST'));
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹2194\.50/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice:/);
});
