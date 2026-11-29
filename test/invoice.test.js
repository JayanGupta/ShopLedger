var { describe, it } = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// ── helpers ──────────────────────────────────────────────────────────
// Build order objects modelled on real orders in data/db.json.
// Items carry the same fields the app stores: id, sku, name, hsn, price, qty.

function makeOrder(items, coupon) {
  var totals = pricing.computeTotals(items, coupon);
  return {
    id: 9999,
    date: '01/01/2022',
    customer: 'Test',
    items: items,
    coupon: coupon || '',
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

// ── Order #1001: mixed 18% + 5% items, no coupon ────────────────────
describe('Order #1001 pattern (18% and 5% items, no coupon)', function () {
  var items = [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
    { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg',    hsn: '0713', price: 165, qty: 2 }
  ];
  var order = makeOrder(items, '');

  it('pricing.computeTotals gives per-HSN GST (18% on tea, 5% on dal)', function () {
    var t = pricing.computeTotals(items, '');
    assert.equal(t.subtotal, 610);
    assert.equal(t.tax, 66.9);
    assert.equal(t.total, 676.9);
  });

  it('invoice now matches checkout: per-HSN GST slabs applied', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.subtotal, 610);
    assert.equal(inv.tax, 66.9);
    assert.equal(inv.total, 676.9);
  });
});

// ── Order #1002: 5% items + SAVE10 coupon ───────────────────────────
describe('Order #1002 pattern (5% items, SAVE10 coupon)', function () {
  var items = [
    { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg',     hsn: '1006', price: 640, qty: 1 },
    { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L',  hsn: '1512', price: 190, qty: 2 }
  ];
  var order = makeOrder(items, 'SAVE10');

  it('pricing.computeTotals gives correct checkout totals', function () {
    var t = pricing.computeTotals(items, 'SAVE10');
    assert.equal(t.subtotal, 1020);
    assert.equal(t.discount, 102);
    assert.equal(t.tax, 45.9);
    assert.equal(t.total, 963.9);
  });

  it('invoice now matches checkout: discount before tax, correct HSN rate', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.subtotal, 1020);
    assert.equal(inv.discount, 102);
    assert.equal(inv.tax, 45.9);
    assert.equal(inv.total, 963.9);
  });
});

// ── Order #1004: SAVE10 on ₹2240, ₹150 cap should apply ────────────
describe('Order #1004 pattern (SAVE10 on ₹2240, ₹150 cap applies)', function () {
  var items = [
    { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
  ];
  var order = makeOrder(items, 'SAVE10');

  it('pricing.computeTotals caps the discount at ₹150', function () {
    var t = pricing.computeTotals(items, 'SAVE10');
    assert.equal(t.subtotal, 2240);
    assert.equal(t.discount, 150);
    assert.equal(t.tax, 104.5);
    assert.equal(t.total, 2194.5);
  });

  it('invoice now matches checkout: discount capped at ₹150', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.subtotal, 2240);
    assert.equal(inv.discount, 150);
    assert.equal(inv.tax, 104.5);
    assert.equal(inv.total, 2194.5);
  });
});

// ── Order #1008: all 18% items, no coupon (the one that matched) ────
describe('Order #1008 pattern (all 18% items, no coupon)', function () {
  var items = [
    { id: 8,  sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g',      hsn: '0902', price: 140, qty: 1 },
    { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml',  hsn: '2106', price: 180, qty: 2 }
  ];
  var order = makeOrder(items, '');

  it('pricing.computeTotals gives correct totals', function () {
    var t = pricing.computeTotals(items, '');
    assert.equal(t.subtotal, 500);
    assert.equal(t.tax, 90);
    assert.equal(t.total, 590);
  });

  it('invoice matches checkout for all-18% no-coupon order', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.subtotal, 500);
    assert.equal(inv.tax, 90);
    assert.equal(inv.discount, 0);
    assert.equal(inv.total, 590);
  });
});

// ── Order #1007: 12% + 5% items, no coupon ──────────────────────────
describe('Order #1007 pattern (12% and 5% items, no coupon)', function () {
  var items = [
    { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml',          hsn: '0405', price: 450, qty: 2 },
    { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L',   hsn: '1512', price: 190, qty: 2 }
  ];
  var order = makeOrder(items, '');

  it('pricing.computeTotals gives per-HSN GST', function () {
    var t = pricing.computeTotals(items, '');
    assert.equal(t.subtotal, 1280);
    assert.equal(t.tax, 127);
    assert.equal(t.total, 1407);
  });

  it('invoice now matches checkout: per-HSN GST slabs applied', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.subtotal, 1280);
    assert.equal(inv.tax, 127);
    assert.equal(inv.total, 1407);
  });
});

// ── CGST/SGST split ─────────────────────────────────────────────────
describe('invoice CGST/SGST split matches pricing', function () {
  var items = [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
    { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg',    hsn: '0713', price: 165, qty: 2 }
  ];
  var order = makeOrder(items, '');

  it('invoice CGST + SGST equals total tax', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.cgst + inv.sgst, inv.tax);
  });

  it('invoice CGST/SGST matches pricing split', function () {
    var t = pricing.computeTotals(items, '');
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.cgst, t.cgst);
    assert.equal(inv.sgst, t.sgst);
  });
});

// ── Per-line GST percent in invoice rows ─────────────────────────────
describe('invoice rows show correct per-line GST percent', function () {
  var items = [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
    { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg',    hsn: '0713', price: 165, qty: 2 }
  ];
  var order = makeOrder(items, '');

  it('tea row shows 18% and dal row shows 5%', function () {
    var inv = invoice.computeInvoiceFigures(order);
    assert.equal(inv.rows[0].gstPercent, 18);
    assert.equal(inv.rows[1].gstPercent, 5);
  });
});
