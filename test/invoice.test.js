const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function order(id, coupon, items) {
  return { id, coupon, items };
}

function line(name, hsn, price, qty) {
  // Persisted orders have HSN but do not save a resolved GST rate.
  return { name, hsn, price, qty, gstRate: null };
}

function assertInvoiceMatchesCheckout(currentOrder) {
  const checkoutFigures = pricing.computeTotals(currentOrder.items, currentOrder.coupon);
  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);

  assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal);
  assert.equal(invoiceFigures.discount, checkoutFigures.discount);
  assert.equal(invoiceFigures.tax, checkoutFigures.tax);
  assert.equal(invoiceFigures.cgst, checkoutFigures.cgst);
  assert.equal(invoiceFigures.sgst, checkoutFigures.sgst);
  assert.equal(invoiceFigures.total, checkoutFigures.total);
  assert.deepEqual(
    invoiceFigures.rows.map(function (r) { return r.gstPercent; }),
    checkoutFigures.lines.map(function (r) { return r.gstPercent; })
  );
}

test('FIXED BEHAVIOUR: order #1001 invoice uses 5% and 12% HSN slabs', function () {
  const items = [line('Rice', '1006', 640, 1), line('Ghee', '0405', 450, 1)];
  assertInvoiceMatchesCheckout(order(1001, '', items));
});

test('FIXED BEHAVIOUR: order #1002 invoice uses SAVE10 before tax', function () {
  const items = [line('Rice', '1006', 640, 1), line('Toor Dal', '0713', 165, 1)];
  assertInvoiceMatchesCheckout(order(1002, 'SAVE10', items));
});

test('FIXED BEHAVIOUR: order #1004 invoice respects SAVE10 cap on ₹2,240', function () {
  const items = [line('Groundnut Oil', '1508', 1120, 1), line('Sunflower Oil', '1512', 1120, 1)];
  assertInvoiceMatchesCheckout(order(1004, 'SAVE10', items));
});

test('FIXED BEHAVIOUR: order #1008 all-18% no-coupon invoice aligns on totals', function () {
  const items = [line('Packaged Tea', '0902', 140, 1), line('Sherbet Concentrate', '2106', 180, 1)];
  assertInvoiceMatchesCheckout(order(1008, '', items));
});

test('CORRECT BEHAVIOUR: invoice matches checkout totals, HSN slabs, and capped discounts', function () {
  const cases = [
    order(1001, '', [line('Rice', '1006', 640, 1), line('Ghee', '0405', 450, 1)]),
    order(1002, 'SAVE10', [line('Rice', '1006', 640, 1), line('Toor Dal', '0713', 165, 1)]),
    order(1004, 'SAVE10', [line('Groundnut Oil', '1508', 1120, 1), line('Sunflower Oil', '1512', 1120, 1)]),
    order(1008, '', [line('Packaged Tea', '0902', 140, 1), line('Sherbet Concentrate', '2106', 180, 1)])
  ];

  cases.forEach(function (currentOrder) {
    const checkoutFigures = pricing.computeTotals(currentOrder.items, currentOrder.coupon);
    const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal, 'subtotal for #' + currentOrder.id);
    assert.equal(invoiceFigures.discount, checkoutFigures.discount, 'discount for #' + currentOrder.id);
    assert.equal(invoiceFigures.tax, checkoutFigures.tax, 'GST for #' + currentOrder.id);
    assert.equal(invoiceFigures.cgst, checkoutFigures.cgst, 'CGST for #' + currentOrder.id);
    assert.equal(invoiceFigures.sgst, checkoutFigures.sgst, 'SGST for #' + currentOrder.id);
    assert.equal(invoiceFigures.total, checkoutFigures.total, 'total for #' + currentOrder.id);
    assert.deepEqual(
      invoiceFigures.rows.map(function (r) { return r.gstPercent; }),
      checkoutFigures.lines.map(function (r) { return r.gstPercent; }),
      'HSN GST slabs for #' + currentOrder.id
    );
  });
});
