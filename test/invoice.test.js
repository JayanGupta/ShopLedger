const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic orders. Omit the optional gstRate to exercise HSN resolution.
function item(name, hsn, price, qty, gstRate) {
  const line = { name, sku: 'SKU-' + hsn, hsn, price, qty };
  if (gstRate !== undefined) line.gstRate = gstRate;
  return line;
}

const mixed = {
  id: 1001, coupon: '',
  items: [item('Rice', '1006', 200, 2), item('Ghee', '0405', 300, 1)]
};

const discounted = {
  id: 1002, coupon: 'SAVE10',
  items: [item('Rice', '1006', 300, 2, 5), item('Ghee', '0405', 400, 1, 12)]
};

const capped = {
  id: 1004, coupon: 'SAVE10',
  items: [item('Rice', '1006', 560, 2), item('Ghee', '0405', 1120, 1)]
};

const standard = {
  id: 1008, coupon: '',
  items: [item('Tea', '0902', 200, 2), item('Coffee', '0901', 100, 1)]
};

function figures(order) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  return { checkout, printed };
}

function summary({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function gstRows(printed) {
  return printed.rows.map(row => [row.gstPercent, row.lineTax]);
}

test('#1001 uses the 5% and 12% HSN slabs', () => {
  const { checkout, printed } = figures(mixed);
  assert.equal(checkout.total, 756);
  assert.deepEqual(summary(printed), {
    subtotal: 700, discount: 0, tax: 56, cgst: 28, sgst: 28, total: 756
  });
  assert.deepEqual(gstRows(printed), [[5, 20], [12, 36]]);
});

test('#1002 applies SAVE10 before calculating GST on each line', () => {
  const { checkout, printed } = figures(discounted);
  assert.equal(checkout.discount, 100);
  assert.equal(checkout.tax, 70.2);
  assert.equal(checkout.total, 970.2);
  assert.deepEqual(summary(printed), {
    subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2
  });
  assert.deepEqual(gstRows(printed), [[5, 27], [12, 43.2]]);
});

test('#1004 caps SAVE10 at 150 on 2240 before GST', () => {
  const { checkout, printed } = figures(capped);
  assert.equal(checkout.discount, 150);
  assert.equal(checkout.total, 2267.65);
  assert.deepEqual(summary(printed), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  assert.deepEqual(gstRows(printed), [[5, 52.25], [12, 125.4]]);
});

test('#1008 matches checkout for 18% items without a coupon', () => {
  const { checkout, printed } = figures(standard);
  assert.deepEqual(summary(printed), summary(checkout));
  assert.deepEqual(summary(printed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(gstRows(printed), [[18, 72], [18, 18]]);
});

test('invoice totals and individual GST rows match checkout for every order', () => {
  for (const order of [mixed, discounted, capped, standard]) {
    const { checkout, printed } = figures(order);
    assert.deepEqual(summary(printed), summary(checkout), 'Totals for #' + order.id);
    assert.deepEqual(printed.rows, checkout.lines.map((line, i) => ({
      name: order.items[i].name,
      sku: order.items[i].sku,
      hsn: order.items[i].hsn,
      qty: order.items[i].qty,
      price: order.items[i].price,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    })), 'Rows for #' + order.id);
  }
});

test('printed SAVE10 invoice shows the capped discount and billed total', () => {
  const checkout = pricing.computeTotals(capped.items, capped.coupon);
  const html = invoice.render({ ...capped, total: checkout.total });
  assert.ok(html.includes('-₹150.00'));
  assert.ok(html.includes('₹177.65'));
  assert.ok(html.includes('₹2267.65'));
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
