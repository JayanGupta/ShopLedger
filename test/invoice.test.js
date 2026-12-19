const { test } = require('node:test');
const assert = require('node:assert/strict');

const coupons = require('../lib/coupons');
const invoice = require('../lib/invoice');
const orders = require('../lib/orders');
const pricing = require('../lib/pricing');

function line(id, name, hsn, price) {
  return { id, sku: 'SKU-' + id, name, hsn, price, qty: 1 };
}

function recordCheckout(items, couponInput = '') {
  const coupon = coupons.normalizeCode(couponInput);
  assert.equal(coupons.validate(coupon, pricing.subtotal(items)).valid, true);

  const checkout = pricing.computeTotals(items, coupon);
  const db = { orders: [], nextOrderId: 1001 };
  const order = orders.add(db, {
    date: '2021-11-15',
    items,
    coupon,
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  });

  return { checkout, order: db.orders[0] };
}

test('CURRENT BEHAVIOUR: checkout and invoice use the same HSN slabs', () => {
  const { checkout, order } = recordCheckout([
    line(1, 'Rice', '1006', 100),
    line(2, 'Ghee', '0405', 100),
    line(3, 'Tea', '0902', 100)
  ]);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(checkout.lines.map(item => item.gstPercent), [5, 12, 18]);
  assert.deepEqual(printed.rows.map(row => row.gstPercent), [5, 12, 18]);
  assert.equal(checkout.tax, 35);
  assert.equal(printed.tax, 35);
});

test('CURRENT BEHAVIOUR: missing or unrecognized HSN falls back to 18%', () => {
  const { checkout, order } = recordCheckout([
    line(1, 'Unclassified item', undefined, 100),
    line(2, 'Item with unknown code', '9999', 100)
  ]);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(checkout.lines.map(item => item.gstPercent), [18, 18]);
  assert.deepEqual(printed.rows.map(row => row.gstPercent), [18, 18]);
  assert.equal(checkout.tax, 36);
  assert.equal(printed.tax, 36);
  assert.equal(checkout.total, 236);
  assert.equal(printed.total, 236);
});

test('CURRENT BEHAVIOUR: SAVE10 is capped at checkout and on the invoice', () => {
  const { checkout, order } = recordCheckout([line(1, 'Tea', '0902', 2000)], ' save10 ');
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(order.coupon, 'SAVE10');
  assert.equal(checkout.discount, 150);
  assert.equal(printed.discount, 150);
  assert.equal(checkout.total, 2183);
  assert.equal(printed.total, 2183);
});

test('CURRENT BEHAVIOUR: FLAT50 reduces the taxable base at checkout and on the invoice', () => {
  const { checkout, order } = recordCheckout([line(1, 'Tea', '0902', 300)], 'FLAT50');
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(checkout.discount, 50);
  assert.equal(printed.discount, 50);
  assert.equal(checkout.lines[0].taxable, 250);
  assert.equal(checkout.tax, 45);
  assert.equal(printed.rows[0].line, 300);
  assert.equal(printed.tax, 45);
  assert.equal(checkout.total, 295);
  assert.equal(printed.total, 295);
});

test('CURRENT BEHAVIOUR: checkout and invoice sum rounded line taxes', () => {
  const { checkout, order } = recordCheckout([
    line(1, 'Tea', '0902', 0.03),
    line(2, 'Coffee', '0901', 0.03)
  ]);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(checkout.lines.map(item => item.tax), [0.01, 0.01]);
  assert.deepEqual(printed.rows.map(row => row.lineTax), [0.01, 0.01]);
  assert.equal(checkout.tax, 0.02);
  assert.equal(printed.tax, 0.02);
  assert.equal(checkout.total, 0.08);
  assert.equal(printed.total, 0.08);
});

test('CURRENT BEHAVIOUR: invoice flags a historical total that differs from checkout pricing', () => {
  const { order } = recordCheckout([line(1, 'Rice', '1006', 100)]);
  const historicalOrder = { ...order, tax: 18, total: 118 };

  assert.equal(invoice.computeInvoiceFigures(order).total, 105);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);

  const html = invoice.render(historicalOrder);
  assert.match(html, /Invoice Total<\/td><td class="r">₹105\.00/);
  assert.match(
    html,
    /Accountant Reconciliation Notice:<\/strong> Invoice computed total \(₹105\.00\) differs from Order Ledger recorded total \(₹118\.00\) by -₹13\.00\./
  );
  assert.equal(historicalOrder.total, 118);
});

test('EXPECTED BEHAVIOUR: invoice uses the configured HSN slabs', () => {
  const { order } = recordCheckout([
    line(1, 'Rice', '1006', 100),
    line(2, 'Ghee', '0405', 100),
    line(3, 'Tea', '0902', 100)
  ]);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(printed.rows.map(row => row.gstPercent), [5, 12, 18]);
  assert.equal(printed.tax, 35);
});

test('EXPECTED BEHAVIOUR: invoice honours the SAVE10 cap', () => {
  const { order } = recordCheckout([line(1, 'Tea', '0902', 2000)], 'SAVE10');
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.discount, 150);
});

test('EXPECTED BEHAVIOUR: invoice calculates GST after FLAT50', () => {
  const { order } = recordCheckout([line(1, 'Tea', '0902', 300)], 'FLAT50');
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.discount, 50);
  assert.equal(printed.rows[0].lineTax, 45);
  assert.equal(printed.tax, 45);
});

test('EXPECTED BEHAVIOUR: invoice GST equals the sum of rounded line taxes', () => {
  const { order } = recordCheckout([
    line(1, 'Tea', '0902', 0.03),
    line(2, 'Coffee', '0901', 0.03)
  ]);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(printed.rows.map(row => row.lineTax), [0.01, 0.01]);
  assert.equal(printed.tax, 0.02);
});

test('EXPECTED BEHAVIOUR: invoice figures match the newly recorded checkout', () => {
  const { order } = recordCheckout([
    line(1, 'Rice', '1006', 200),
    line(2, 'Tea', '0902', 200)
  ], 'FLAT50');
  const { subtotal, discount, tax, total } = invoice.computeInvoiceFigures(order);

  assert.deepEqual({ subtotal, discount, tax, total }, {
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    total: order.total
  });
});

test('EXPECTED BEHAVIOUR: invoice retains the 18% fallback for unknown HSN', () => {
  const { order } = recordCheckout([line(1, 'Item with unknown code', '9999', 100)]);
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.rows[0].gstPercent, 18);
  assert.equal(printed.tax, 18);
  assert.equal(printed.total, 118);
});

test('EXPECTED BEHAVIOUR: inactive or unknown historical coupons remain visible without an applied discount', () => {
  const { order } = recordCheckout([line(1, 'Tea', '0902', 1000)], 'SAVE10');

  for (const coupon of ['DIWALI20', 'REMOVED_COUPON']) {
    const historicalOrder = { ...order, coupon };
    const printed = invoice.computeInvoiceFigures(historicalOrder);
    const html = invoice.render(historicalOrder);

    assert.equal(printed.discount, 0);
    assert.equal(printed.total, 1180);
    assert.ok(html.includes('Coupon on Record:</strong><br>' + coupon));
    assert.doesNotMatch(html, /Promo Applied:|Coupon Discount/);
    assert.match(html, /Accountant Reconciliation Notice/);
    assert.equal(historicalOrder.total, 1062);
  }
});
