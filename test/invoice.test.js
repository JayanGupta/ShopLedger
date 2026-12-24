const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, sku, name, price, qty, hsn, gstRate) {
  return { id, sku, name, price, qty, hsn, gstRate };
}

function order(id, items, coupon) {
  return { id, items, coupon: coupon || '' };
}

function assertInvoiceMatchesCheckout(currentOrder, expected) {
  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
  const checkoutFigures = pricing.computeTotals(currentOrder.items, currentOrder.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: expected.subtotal,
    discount: expected.discount,
    tax: expected.tax,
    cgst: expected.cgst,
    sgst: expected.sgst,
    total: expected.total,
    rows: expected.rows
  });
  assert.deepStrictEqual(invoiceFigures, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    rows: checkoutFigures.lines.map((line, index) => ({
      name: line.name,
      sku: currentOrder.items[index].sku,
      hsn: line.hsn,
      qty: currentOrder.items[index].qty,
      price: currentOrder.items[index].price,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    }))
  });
}

test('CURRENT BEHAVIOUR: order #1001 uses 18% and 5% slabs with no coupon', () => {
  const currentOrder = order(1001, [
    item(8, 'BEV-001', 'Assam CTC Masala Chai 250g', 140, 2, '0902', 18),
    item(2, 'GRN-002', 'Unpolished Toor Dal 1kg', 165, 2, '0713', 5)
  ]);

  assertInvoiceMatchesCheckout(currentOrder, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    cgst: 33.45,
    sgst: 33.45,
    total: 676.9,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  });
});

test('CURRENT BEHAVIOUR: order #1002 applies SAVE10 before 5% GST', () => {
  const currentOrder = order(1002, [
    item(1, 'GRN-001', 'Indrayani Basmati Rice 5kg', 640, 1, '1006', 5),
    item(4, 'OIL-001', 'Cold-Pressed Sunflower Oil 1L', 190, 2, '1512', 5)
  ], 'SAVE10');

  assertInvoiceMatchesCheckout(currentOrder, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
});

test('CURRENT BEHAVIOUR: order #1004 caps SAVE10 discount at 150 on ₹2,240', () => {
  const currentOrder = order(1004, [
    item(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5)
  ], 'SAVE10');

  assertInvoiceMatchesCheckout(currentOrder, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
});

test('CURRENT BEHAVIOUR: order #1008 applies 18% GST to both 18% items with no coupon', () => {
  const currentOrder = order(1008, [
    item(8, 'BEV-001', 'Assam CTC Masala Chai 250g', 140, 1, '0902', 18),
    item(12, 'BEV-003', 'Kokum Sherbet Concentrate 750ml', 180, 2, '2106', 18)
  ]);

  assertInvoiceMatchesCheckout(currentOrder, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
});

test('CORRECT BEHAVIOUR: invoice matches checkout for mixed slabs and capped coupon', () => {
  const currentOrder = order(1004, [
    item(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5),
    item(6, 'GHEE-001', 'A2 Gir Cow Ghee 500ml', 450, 1, '0405', 12)
  ], 'SAVE10');

  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
  const checkoutFigures = pricing.computeTotals(currentOrder.items, currentOrder.coupon);

  assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal);
  assert.equal(invoiceFigures.discount, checkoutFigures.discount);
  assert.equal(invoiceFigures.tax, checkoutFigures.tax);
  assert.equal(invoiceFigures.total, checkoutFigures.total);
  assert.deepStrictEqual(invoiceFigures.rows.map(row => row.gstPercent), [5, 12]);
});
