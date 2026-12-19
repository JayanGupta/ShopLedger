var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function checkInvoice(order, expected) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  Object.keys(expected).forEach(function (key) {
    assert.equal(figures[key], expected[key], key);
  });
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(figures[key], billed[key], key + ' differs from checkout');
  });
  assert.equal(figures.rows.length, billed.lines.length);
  billed.lines.forEach(function (line, index) {
    var row = figures.rows[index];
    assert.equal(row.gstPercent, line.gstPercent, 'GST rate for ' + line.name);
    assert.equal(row.lineTax, line.tax, 'GST amount for ' + line.name);
    assert.equal(row.line, line.gross, 'Gross amount for ' + line.name);
  });
}

test('#1001: mixed HSN slabs resolve to 5% and 12% without a coupon', function () {
  checkInvoice({ coupon: null, items: [
    { name: 'Rice', price: 45, qty: 2, hsn: '1006', gstRate: null },
    { name: 'Ghee', price: 520, qty: 1, hsn: '0405', gstRate: null }
  ] }, { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('#1002: SAVE10 reduces the taxable amount before GST', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Rice', price: 100, qty: 6, hsn: '1006', gstRate: null },
    { name: 'Oil', price: 210, qty: 2, hsn: '1508', gstRate: null }
  ] }, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('#1003: FLAT50 is shared across 12% and 18% lines', function () {
  checkInvoice({ coupon: 'FLAT50', items: [
    { name: 'Butter', price: 260, qty: 1, hsn: '0405', gstRate: null },
    { name: 'Tea', price: 140, qty: 1, hsn: '0902', gstRate: null }
  ] }, { subtotal: 400, discount: 50, tax: 49.35, total: 399.35 });
});

test('#1004: SAVE10 on ₹2,240 caps the discount at ₹150', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Groundnut oil', price: 280, qty: 8, hsn: '1508', gstRate: null }
  ] }, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('#1005: FLAT50 is shared across 5% and 18% lines', function () {
  checkInvoice({ coupon: 'FLAT50', items: [
    { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: null },
    { name: 'Syrup', price: 180, qty: 2, hsn: '2106', gstRate: null }
  ] }, { subtotal: 1000, discount: 50, tax: 91.96, total: 1041.96 });
});

test('#1006: WELCOME rounds each line tax before summing', function () {
  checkInvoice({ coupon: 'WELCOME', items: [
    { name: 'Ghee', price: 450, qty: 2, hsn: '0405', gstRate: null },
    { name: 'Coffee', price: 310, qty: 1, hsn: '0901', gstRate: null }
  ] }, { subtotal: 1210, discount: 60.5, tax: 155.61, total: 1305.11 });
});

test('#1007: pending orders use the same GST slabs as completed sales', function () {
  checkInvoice({ status: 'pending', coupon: null, items: [
    { name: 'Ghee', price: 450, qty: 2, hsn: '0405', gstRate: null },
    { name: 'Oil', price: 190, qty: 2, hsn: '1512', gstRate: null }
  ] }, { subtotal: 1280, discount: 0, tax: 127, total: 1407 });
});

test('#1008: both 18% lines retain their full value without a coupon', function () {
  checkInvoice({ coupon: null, items: [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 150, qty: 2, hsn: '0901', gstRate: null }
  ] }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('A capped discount is apportioned across slabs and odd GST paise split once', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Rice', price: 100, qty: 8, hsn: '1006', gstRate: null },
    { name: 'Ghee', price: 180, qty: 8, hsn: '0405', gstRate: null }
  ] }, { discount: 150, tax: 198.55, cgst: 99.28, sgst: 99.27, total: 2288.55 });
});

test('A flat discount at the minimum spend reduces GST', function () {
  checkInvoice({ coupon: 'FLAT50', items: [
    { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: null }
  ] }, { discount: 50, tax: 45, total: 295 });
});

test('Below-minimum coupons are ignored', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Tea', price: 499, qty: 1, hsn: '0902', gstRate: null }
  ] }, { discount: 0, tax: 89.82, total: 588.82 });
});

test('Explicit zero and fractional rates take precedence over HSN defaults', function () {
  checkInvoice({ coupon: null, items: [
    { name: 'Exempt', price: 100, qty: 1, hsn: '0902', gstRate: 0 },
    { name: 'Reduced', price: 100, qty: 1, hsn: '0901', gstRate: 0.05 }
  ] }, { tax: 5, total: 205 });
});

test('Unknown HSN falls back to 18% and inactive or unknown coupons give no discount', function () {
  ['DIWALI20', 'UNKNOWN'].forEach(function (coupon) {
    checkInvoice({ coupon: coupon, items: [
      { name: 'Other', price: 1000, qty: 1, hsn: '9999', gstRate: null }
    ] }, { discount: 0, tax: 180, total: 1180 });
  });
});

test('Printed invoice preserves product details and shows discounted GST without a false warning', function () {
  var order = {
    id: 1010, coupon: 'SAVE10', total: 982.8,
    items: [
      { name: 'Rice & grains', sku: 'R-1', hsn: '1006', price: 200, qty: 2 },
      { name: 'Butter', sku: 'B-2', hsn: '0405', price: 300, qty: 2 }
    ]
  };
  var before = structuredClone(order);
  var html = invoice.render(order);

  assert.deepEqual(order, before);
  assert.match(html, /Rice &amp; grains/);
  assert.match(html, /SKU: R-1/);
  var text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes('1006 2 ₹200.00 5% ₹18.00 ₹400.00'));
  assert.ok(text.includes('0405 2 ₹300.00 12% ₹64.80 ₹600.00'));
  assert.ok(text.includes('Coupon Discount (SAVE10) -₹100.00'));
  assert.ok(text.includes('Invoice Total ₹982.80'));
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('A real one-paise difference still triggers the reconciliation notice', function () {
  var html = invoice.render({
    id: 1011, total: 104.99,
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
  });
  assert.match(html, /Accountant Reconciliation Notice/);
  assert.match(html, /₹105\.00.*₹104\.99.*\+₹0\.01/);
});

test('Printable invoices format numeric strings without modifying the order', function () {
  var order = {
    id: 1012, total: 211.05,
    items: [{ name: 'Rice', hsn: '1006', price: '100.50', qty: '2' }]
  };
  var before = structuredClone(order);
  var text = invoice.render(order).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes('1006 2 ₹100.50 5% ₹10.05 ₹201.00'));
  assert.ok(text.includes('Invoice Total ₹211.05'));
  assert.deepEqual(order, before);
});

test('SAVE10 includes its minimum and stops growing at the cap', function () {
  [
    { price: 499.99, discount: 0 },
    { price: 500, discount: 50 },
    { price: 1499.90, discount: 149.99 },
    { price: 1500, discount: 150 },
    { price: 1500.10, discount: 150 }
  ].forEach(function (sale) {
    checkInvoice({ coupon: 'SAVE10', items: [
      { name: 'Rice', hsn: '1006', price: sale.price, qty: 1 }
    ] }, { discount: sale.discount });
  });
});

test('100 seeded mixed-slab carts match an independent integer-paise calculation', function () {
  var seed = 1004;
  function next(limit) {
    seed = seed * 16807 % 2147483647;
    return seed % limit;
  }

  var rates = { '1006': 5, '0405': 12, '0902': 18 };
  for (var i = 0; i < 100; i++) {
    var items = Object.keys(rates).map(function (hsn) {
      return { hsn: hsn, price: (1 + next(30000)) / 100, qty: 1 + next(4) };
    });
    var order = { items: items, coupon: 'SAVE10' };
    var before = structuredClone(order);
    var figures = invoice.computeInvoiceFigures(order);
    assert.deepEqual(order, before);

    var gross = items.map(function (item) { return Math.round(item.price * 100) * item.qty; });
    var subtotal = gross.reduce(function (sum, line) { return sum + line; }, 0);
    var discount = subtotal < 50000 ? 0 : Math.min(15000, Math.round(subtotal / 10));
    var tax = 0;
    items.forEach(function (item, index) {
      var taxable = gross[index] - Math.round(gross[index] * discount / subtotal);
      var lineTax = Math.round(taxable * rates[item.hsn] / 100);
      assert.equal(figures.rows[index].lineTax, lineTax / 100, 'cart ' + i + ', HSN ' + item.hsn);
      tax += lineTax;
    });
    assert.equal(figures.discount, discount / 100, 'cart ' + i);
    assert.equal(figures.tax, tax / 100, 'cart ' + i);
    assert.equal(figures.total, (subtotal - discount + tax) / 100, 'cart ' + i);
  }
});
