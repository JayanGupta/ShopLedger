const test = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const config = require('../config');

// Synthetic fixtures with the same fields as lines saved by routes/orders.js.
function line(id, sku, name, hsn, price, qty) {
  return { id, sku, name, hsn, price, qty };
}

function figures({ subtotal, tax, discount, total }) {
  return { subtotal, tax, discount, total };
}

function compare(order, expectedCheckout, expectedInvoice) {
  const checkout = figures(pricing.computeTotals(order.items, order.coupon));
  const printed = figures(invoice.computeInvoiceFigures(order));
  assert.deepEqual(checkout, expectedCheckout, 'checkout figures');
  assert.deepEqual(printed, expectedInvoice, 'invoice figures');
  return { checkout, printed };
}

test('#1001 invoice uses the 5% and 12% HSN slabs', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      line(1, 'RICE', 'Rice', '1006', 640, 1),
      line(2, 'GHEE', 'Ghee', '0405', 450, 1)
    ]
  };
  const expected = { subtotal: 1090, tax: 86, discount: 0, total: 1176 };
  compare(order, expected, expected);
  const { rows, tax } = invoice.computeInvoiceFigures(order);
  assert.deepEqual(rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(rows.map(row => row.lineTax), [32, 54]);
  assert.equal(rows.reduce((sum, row) => sum + row.lineTax, 0), tax);
});

test('#1002 invoice applies SAVE10 before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [line(1, 'RICE', 'Rice', '1006', 600, 1)]
  };
  const expected = { subtotal: 600, tax: 27, discount: 60, total: 567 };
  compare(order, expected, expected);
  assert.equal(invoice.computeInvoiceFigures(order).rows[0].lineTax, expected.tax);
});

test('#1004 invoice caps SAVE10 at ₹150 before GST on ₹2,240', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [line(3, 'OIL', 'Groundnut oil', '1508', 1120, 2)]
  };
  const expected = { subtotal: 2240, tax: 104.50, discount: 150, total: 2194.50 };
  compare(order, expected, expected);
  assert.equal(invoice.computeInvoiceFigures(order).rows[0].lineTax, expected.tax);
});

test('#1008 invoice matches checkout for all 18% items with no coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      line(4, 'TEA', 'Tea', '0902', 250, 2),
      line(5, 'COFFEE', 'Coffee', '0901', 300, 1)
    ]
  };
  const expected = { subtotal: 800, tax: 144, discount: 0, total: 944 };
  const { checkout, printed } = compare(order, expected, expected);
  assert.deepEqual(printed, checkout);
});

test('invoice matches checkout for #1001, #1002, #1004 and #1008', () => {
  const { hsnSlabs } = require('../config').tax;
  const orders = [
    { id: 1001, coupon: '', items: [
      line(1, 'RICE', 'Rice', '1006', 640, 1),
      line(2, 'GHEE', 'Ghee', '0405', 450, 1)
    ] },
    { id: 1002, coupon: 'SAVE10', items: [line(1, 'RICE', 'Rice', '1006', 600, 1)] },
    { id: 1004, coupon: 'SAVE10', items: [line(3, 'OIL', 'Groundnut oil', '1508', 1120, 2)] },
    { id: 1008, coupon: '', items: [
      line(4, 'TEA', 'Tea', '0902', 250, 2),
      line(5, 'COFFEE', 'Coffee', '0901', 300, 1)
    ] }
  ];

  const actual = {};
  const expected = {};
  for (const order of orders) {
    const printed = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    actual[order.id] = {
      ...figures(printed),
      gstPercent: printed.rows.map(row => row.gstPercent)
    };
    expected[order.id] = {
      ...figures(checkout),
      gstPercent: order.items.map(item => hsnSlabs[item.hsn])
    };
  }
  assert.deepEqual(actual, expected);
});

for (const [change, replacement] of [
  ['deactivated', { active: false }],
  ['removed', null],
  ['changed in value', { value: 5 }]
]) {
  test('reprint preserves checkout when SAVE10 is ' + change, () => {
    const items = [
      line(1, 'RICE', 'Rice', '1006', 123.45, 3),
      line(2, 'GHEE', 'Ghee', '0405', 249.99, 1)
    ];
    const billed = pricing.computeTotals(items, 'SAVE10');
    const order = { items, coupon: 'SAVE10', ...figures(billed) };
    const original = config.coupons;
    try {
      config.coupons = { ...original };
      if (replacement) config.coupons.SAVE10 = { ...original.SAVE10, ...replacement };
      else delete config.coupons.SAVE10;

      const printed = invoice.computeInvoiceFigures(order);
      assert.deepEqual(figures(printed), figures(billed));
      assert.deepEqual(printed.rows.map(row => row.lineTax), billed.lines.map(it => it.tax));
      const html = invoice.render(order);
      assert.ok(html.includes('-₹' + billed.discount.toFixed(2)));
      assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
    } finally {
      config.coupons = original;
    }
  });
}

test('recorded zero overrides an eligible coupon', () => {
  const items = [{ price: 600, qty: 1, hsn: '1006' }];
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10', discount: 0 });
  assert.deepEqual(figures(printed), figures(pricing.computeTotals(items, '')));
});

test('missing or invalid recorded discount falls back to checkout', () => {
  const items = [{ price: 600, qty: 1 }];
  const order = { items, coupon: 'SAVE10' };
  const expected = figures(pricing.computeTotals(items, order.coupon));
  assert.deepEqual(figures(invoice.computeInvoiceFigures(order)), expected);
  for (const discount of [null, '30', NaN, Infinity, -1, 600.01]) {
    assert.deepEqual(figures(invoice.computeInvoiceFigures({ ...order, discount })), expected);
  }
});

test('a discount equal to subtotal leaves no GST or balance', () => {
  const printed = invoice.computeInvoiceFigures({ items: [{ price: 50, qty: 2 }], discount: 100 });
  assert.deepEqual(figures(printed), { subtotal: 100, discount: 100, tax: 0, total: 0 });
});

test('empty order has no rows and zero totals', () => {
  assert.deepEqual(invoice.computeInvoiceFigures({ discount: 0 }), {
    subtotal: 0, discount: 0, tax: 0, cgst: 0, sgst: 0, total: 0, rows: []
  });
});

test('string price and qty render correctly with the default 18% GST for missing HSN', () => {
  const order = { items: [{ price: '25.50', qty: '2' }], discount: 1, total: 59 };
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.rows[0].gstPercent, 18);
  assert.equal(printed.rows[0].line, 51);
  assert.equal(printed.tax, 9);
  const html = invoice.render(order);
  assert.ok(html.includes('₹25.50'));
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('rounded row GST and CGST plus SGST each sum to total GST', () => {
  const items = [{ price: 123.45, qty: 3, hsn: '1006' }, { price: 249.99, qty: 1, hsn: '0405' }];
  const { rows, tax, cgst, sgst } = invoice.computeInvoiceFigures({ items, discount: 62.03 });
  assert.equal(tax, 43.67);
  assert.equal(pricing.round2(rows.reduce((sum, row) => sum + row.lineTax, 0)), tax);
  assert.equal(pricing.round2(cgst + sgst), tax);
});
