const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Entirely in-memory fixtures. Undefined gstRate models HSN-only saved lines.
// #1001 deliberately uses the ticket's requested 5% / 12% mix.
function item(id, name, hsn, price, qty) {
  return { id, name, sku: 'TEST-' + id, hsn, price, qty, gstRate: undefined };
}

function characterize(order, expectedInvoice, expectedCheckout, expectedRows) {
  const actual = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(actual, {
    ...expectedInvoice,
    rows: order.items.map((line, index) => ({
      name: line.name,
      sku: line.sku,
      hsn: line.hsn,
      qty: line.qty,
      price: line.price,
      gstPercent: expectedRows[index][0],
      line: expectedRows[index][1],
      lineTax: expectedRows[index][2]
    }))
  });
  const { lines, ...checkoutFigures } = checkout;
  assert.deepStrictEqual(checkoutFigures, expectedCheckout);
  assert.deepStrictEqual(lines.map(line => line.gstPercent),
    order.items.map(line => ({ '1006': 5, '0405': 12, '1512': 5,
      '1508': 5, '0902': 18, '2106': 18 })[line.hsn]));
}

test('CURRENT BEHAVIOUR: #1001 uses 5% and 12% HSN slabs without gstRate', () => {
  const order = { id: 1001, coupon: '', items: [
    item(1, 'Rice', '1006', 640, 1),
    item(7, 'Butter', '0405', 260, 1)
  ] };
  characterize(order,
    { subtotal: 900, discount: 0, tax: 63.2, cgst: 31.6, sgst: 31.6, total: 963.2 },
    { subtotal: 900, discount: 0, taxable: 900, tax: 63.2,
      cgst: 31.6, sgst: 31.6, total: 963.2 },
    [[5, 640, 32], [12, 260, 31.2]]);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before HSN GST', () => {
  const order = { id: 1002, coupon: 'SAVE10', items: [
    item(1, 'Rice', '1006', 640, 1),
    item(4, 'Sunflower oil', '1512', 190, 2)
  ] };
  characterize(order,
    { subtotal: 1020, discount: 102, tax: 45.9,
      cgst: 22.95, sgst: 22.95, total: 963.9 },
    { subtotal: 1020, discount: 102, taxable: 918, tax: 45.9,
      cgst: 22.95, sgst: 22.95, total: 963.9 },
    [[5, 640, 28.8], [5, 380, 17.1]]);
});

test('CURRENT BEHAVIOUR: #1004 respects SAVE10 cap on 2240 subtotal', () => {
  const order = { id: 1004, coupon: 'SAVE10', items: [
    item(5, 'Groundnut oil', '1508', 1120, 2)
  ] };
  characterize(order,
    { subtotal: 2240, discount: 150, tax: 104.5,
      cgst: 52.25, sgst: 52.25, total: 2194.5 },
    { subtotal: 2240, discount: 150, taxable: 2090, tax: 104.5,
      cgst: 52.25, sgst: 52.25, total: 2194.5 },
    [[5, 2240, 104.5]]);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for all 18% without coupon', () => {
  const order = { id: 1008, coupon: '', items: [
    item(8, 'Tea', '0902', 140, 1),
    item(12, 'Kokum concentrate', '2106', 180, 2)
  ] };
  characterize(order,
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    { subtotal: 500, discount: 0, taxable: 500, tax: 90,
      cgst: 45, sgst: 45, total: 590 },
    [[18, 140, 25.2], [18, 360, 64.8]]);
});

test('Invoice matches checkout for mixed HSN slabs and capped pre-tax SAVE10', () => {
  const order = { id: 2001, coupon: 'SAVE10', items: [
    item(5, 'Oil', '1508', 1000, 2),
    item(7, 'Butter', '0405', 300, 1),
    item(8, 'Tea', '0902', 200, 1)
  ] };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  assert.deepStrictEqual(
    [checkout.subtotal, checkout.discount, checkout.tax, checkout.total],
    [2500, 150, 161.68, 2511.68]);
  const actual = invoice.computeInvoiceFigures(order);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.strictEqual(actual[field], checkout[field], field);
  }
  assert.deepStrictEqual(actual.rows.map(row => [row.gstPercent, row.lineTax]),
    [[5, 94], [12, 33.84], [18, 33.84]]);
  assert.deepStrictEqual(actual.rows.map(row => row.lineTax),
    checkout.lines.map(line => line.tax));
  const html = invoice.render({ ...order, total: checkout.total });
  assert.match(html, /2511\.68/);
  assert.match(html, /161\.68/);
  assert.match(html, /150\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
