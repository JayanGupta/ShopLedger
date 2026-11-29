var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(id, name, sku, hsn, price, qty) {
  return { id: id, name: name, sku: sku, hsn: hsn, gstRate: undefined, price: price, qty: qty };
}

function calculate(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    pricing: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses 5% and 12% HSN GST before totals', function () {
  var order = { coupon: '', items: [
    item(2, 'Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2),
    item(7, 'Pasteurized Table Butter 500g', 'DRY-002', '0405', 260, 1)
  ] };
  var result = calculate(order);

  assert.deepEqual(result.invoice, {
    subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7,
    rows: [
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Pasteurized Table Butter 500g', sku: 'DRY-002', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  });
  assert.equal(result.pricing.total, 637.7);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before 5% HSN GST', function () {
  var order = { coupon: 'SAVE10', items: [
    item(1, 'Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
    item(4, 'Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
  ] };
  var result = calculate(order);

  assert.deepEqual(result.invoice, {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.equal(result.pricing.total, 963.9);
});

test('CURRENT BEHAVIOUR: #1004 invoice honors the SAVE10 150-rupee cap before 5% GST', function () {
  var order = { coupon: 'SAVE10', items: [
    item(5, 'Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)
  ] };
  var result = calculate(order);

  assert.deepEqual(result.invoice, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepEqual({ discount: result.pricing.discount, total: result.pricing.total }, { discount: 150, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: #1008 invoice matches pricing when all items use 18% GST and no coupon', function () {
  var order = { coupon: '', items: [
    item(8, 'Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
    item(12, 'Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
  ] };
  var result = calculate(order);

  assert.deepEqual(result.invoice, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.equal(result.pricing.total, result.invoice.total);
});

test('invoice matches checkout for capped SAVE10 before HSN GST is calculated', function () {
  var order = { coupon: 'SAVE10', items: [
    item(5, 'Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)
  ] };
  var result = calculate(order);

  assert.deepEqual({
    subtotal: result.invoice.subtotal,
    discount: result.invoice.discount,
    tax: result.invoice.tax,
    cgst: result.invoice.cgst,
    sgst: result.invoice.sgst,
    total: result.invoice.total,
    gstPercent: result.invoice.rows[0].gstPercent,
    lineTax: result.invoice.rows[0].lineTax
  }, {
    subtotal: result.pricing.subtotal,
    discount: result.pricing.discount,
    tax: result.pricing.tax,
    cgst: result.pricing.cgst,
    sgst: result.pricing.sgst,
    total: result.pricing.total,
    gstPercent: result.pricing.lines[0].gstPercent,
    lineTax: result.pricing.lines[0].tax
  });
});
