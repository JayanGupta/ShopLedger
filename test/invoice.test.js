const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout snapshots carry HSN but omit the optional gstRate override.
const orders = require('../lib/orders');
const reports = require('../lib/reports');
const config = require('../config');

function saveOrder(order, totals) {
  const db = { nextOrderId: 1, orders: [] };
  orders.add(db, { ...order, pricingTotals: totals });
  return JSON.parse(JSON.stringify(db.orders[0]));
}

const cases = [
  {
    name: '#1001 prints the 5% and 12% slabs',
    items: [{ price: 90, qty: 1, hsn: '1006' }, { price: 520, qty: 1, hsn: '0405' }],
    coupon: '', checkoutTotal: 676.90,
    figures: [610, 0, 66.90, 33.45, 33.45, 676.90], lineTaxes: [4.50, 62.40], rates: [5, 12]
  },
  {
    name: '#1002 applies SAVE10 before GST',
    items: [{ price: 640, qty: 1, hsn: '1006' }, { price: 190, qty: 2, hsn: '1512' }],
    coupon: 'SAVE10', checkoutTotal: 963.90,
    figures: [1020, 102, 45.90, 22.95, 22.95, 963.90], lineTaxes: [28.80, 17.10], rates: [5, 5]
  },
  {
    name: '#1004 caps SAVE10 at 150 before GST',
    items: [{ price: 560, qty: 4, hsn: '1006' }],
    coupon: 'SAVE10', checkoutTotal: 2194.50,
    figures: [2240, 150, 104.50, 52.25, 52.25, 2194.50], lineTaxes: [104.50], rates: [5]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 matches checkout at 18%',
    items: [{ price: 250, qty: 2, hsn: '0902' }],
    coupon: '', checkoutTotal: 590,
    figures: [500, 0, 90, 45, 45, 590], lineTaxes: [90]
  }
];

for (const fixture of cases) {
  test(fixture.name, () => {
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    const printed = invoice.computeInvoiceFigures(saveOrder(fixture, checkout));
    assert.equal(checkout.total, fixture.checkoutTotal);
    if (fixture.checkoutTotal === 2194.50) assert.equal(checkout.discount, 150);
    const { subtotal, discount, tax, cgst, sgst, total } = printed;
    assert.deepEqual([subtotal, discount, tax, cgst, sgst, total], fixture.figures);
    assert.deepEqual(printed.rows.map(row => row.lineTax), fixture.lineTaxes);
    assert.deepEqual(printed.rows.map(row => row.gstPercent), fixture.rates || [18]);
  });
}

test('invoice matches checkout for mixed GST slabs and a capped SAVE10 coupon', () => {
  const order = {
    items: [
      { price: 640, qty: 2, hsn: '1006' },
      { price: 480, qty: 2, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(saveOrder(order, checkout));
  assert.equal(checkout.discount, 150);

  function summary(figures, lines) {
    const { subtotal, discount, tax, cgst, sgst, total } = figures;
    return { subtotal, discount, tax, cgst, sgst, total, lines };
  }

  assert.deepEqual(
    summary(printed, printed.rows.map(row => [row.gstPercent, row.lineTax])),
    summary(checkout, checkout.lines.map(line => [line.gstPercent, line.tax]))
  );
});

test('reloaded invoice survives changes to rates, coupon cap, activation and deletion', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1280, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 480, qty: 2, hsn: '0405' }
    ]
  };
  const totals = pricing.computeTotals(order.items, order.coupon);
  const saved = saveOrder(order, totals);
  const originalPrint = invoice.render(saved);
  assert.deepEqual(saved.pricingSnapshot, { version: 1, ...totals });
  const coupon = config.coupons.SAVE10;
  const rate = config.tax.hsnSlabs['1006'];
  try {
    config.tax.hsnSlabs['1006'] = 18;
    config.coupons.SAVE10 = { ...coupon, maxDiscount: 50 };
    assert.equal(pricing.computeTotals(order.items, order.coupon).discount, 50);
    assert.equal(invoice.render(saved), originalPrint);
    config.coupons.SAVE10.active = false;
    assert.equal(invoice.render(saved), originalPrint);
    delete config.coupons.SAVE10;
    assert.equal(invoice.render(saved), originalPrint);
    const next = pricing.computeTotals(order.items, order.coupon);
    assert.equal(next.lines[0].gstPercent, 18);
    assert.equal(next.discount, 0);
  } finally {
    config.tax.hsnSlabs['1006'] = rate;
    config.coupons.SAVE10 = coupon;
  }
});

test('repeated product IDs retain positional line amounts and checkout rounding', () => {
  const item = { id: 7, price: 250.05, hsn: '1006' };
  const order = { coupon: 'SAVE10', items: [1, 3].map(qty => ({ ...item, qty })) };
  const totals = pricing.computeTotals(order.items, order.coupon);
  const saved = saveOrder(order, totals);
  const printed = invoice.computeInvoiceFigures(saved);
  assert.equal(printed.issue, '');
  assert.equal(printed.discount, 100.02);
  assert.deepEqual(printed.rows.map(row => row.discount), [25.01, 75.02]);
  assert.deepEqual(printed.rows.map(row => row.net), totals.lines.map(line => line.net));
  assert.deepEqual([printed.cgst, printed.sgst, printed.total], [totals.cgst, totals.sgst, totals.total]);
});

test('legacy #1002 prints only recorded amounts and never modifies the order', () => {
  const legacy = { ...cases[1], id: 1002, subtotal: 1020, discount: 102, tax: 45.90, total: 963.90 };
  const before = JSON.stringify(legacy);
  const html = invoice.render(legacy);
  for (const amount of ['₹102.00', '₹45.90', '₹963.90']) assert.ok(html.includes(amount));
  assert.match(html, /Breakdown unavailable for this historical order/);
  assert.equal(invoice.computeInvoiceFigures(legacy).rows[0].lineTax, null);
  assert.equal(JSON.stringify(legacy), before);
  delete legacy.total;
  assert.match(invoice.render(legacy), /Invoice Total<\/td><td class="r">Unavailable/);
  assert.equal(reports.getGstReconciliation({ orders: [legacy] }).rows[0].matched, false);
});

test('partial and conflicting snapshots are flagged on the invoice and in reconciliation', () => {
  const order = cases[1];
  const saved = saveOrder(order, pricing.computeTotals(order.items, order.coupon));
  saved.discount = 100;
  assert.match(invoice.render(saved), /differs from the recorded bill/);
  assert.equal(invoice.computeInvoiceFigures(saved).discount, 102);
  assert.equal(reports.getGstReconciliation({ orders: [saved] }).mismatchCount, 1);
  delete saved.pricingSnapshot.lines[0].tax;
  assert.match(invoice.render(saved), /incomplete or inconsistent/);
  assert.equal(invoice.computeInvoiceFigures(saved).rows[0].lineTax, null);
  const row = reports.getGstReconciliation({ orders: [saved] }).rows[0];
  assert.equal(row.orderId, saved.id);
  assert.equal(row.matched, false);
});
