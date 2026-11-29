const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function calculate(items, coupon) {
  const order = { id: 1, items, coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(items, coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001-like mixed 5% and 12% order has matching invoice and checkout figures without a coupon', function () {
  const items = [
    item('Unpolished Toor Dal 1kg', 165, 2, '0713', 5),
    item('Table Butter 500g', 140, 2, '0405', 12)
  ];
  const result = calculate(items, '');

  assert.deepEqual(result.invoice, {
    subtotal: 610,
    discount: 0,
    tax: 50.1,
    cgst: 25.05,
    sgst: 25.05,
    total: 660.1,
    rows: [
      { name: 'Unpolished Toor Dal 1kg', sku: '-', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Table Butter 500g', sku: '-', hsn: '0405', qty: 2, price: 140, gstPercent: 12, line: 280, lineTax: 33.6 }
    ]
  });
  assert.equal(result.checkout.subtotal, 610);
  assert.equal(result.checkout.discount, 0);
  assert.equal(result.checkout.tax, 50.1);
  assert.equal(result.checkout.total, 660.1);
});

test('invoice matches checkout HSN slabs and applies SAVE10 to taxable values before GST', function () {
  const items = [
    item('Unpolished Toor Dal 1kg', 165, 2, '0713', null),
    item('Table Butter 500g', 140, 2, '0405', null)
  ];
  const result = calculate(items, 'SAVE10');

  assert.deepEqual(result.invoice, {
    subtotal: 610,
    discount: 61,
    tax: 45.09,
    cgst: 22.55,
    sgst: 22.54,
    total: 594.09,
    rows: [
      { name: 'Unpolished Toor Dal 1kg', sku: '-', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 14.85 },
      { name: 'Table Butter 500g', sku: '-', hsn: '0405', qty: 2, price: 140, gstPercent: 12, line: 280, lineTax: 30.24 }
    ]
  });
  assert.equal(result.invoice.subtotal, result.checkout.subtotal);
  assert.equal(result.invoice.discount, result.checkout.discount);
  assert.equal(result.invoice.tax, result.checkout.tax);
  assert.equal(result.invoice.total, result.checkout.total);
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.lineTax; }), result.checkout.lines.map(function (line) { return line.tax; }));
});

test('printed invoice shows checkout line GST and separate CGST and SGST amounts', function () {
  const items = [
    item('Unpolished Toor Dal 1kg', 165, 2, '0713', null),
    item('Table Butter 500g', 140, 2, '0405', null)
  ];
  const result = calculate(items, 'SAVE10');
  const html = invoice.render({ id: 1001, items, coupon: 'SAVE10', total: result.checkout.total });

  assert.ok(html.includes('<td class="r">5%</td><td class="r">₹14.85</td>'));
  assert.ok(html.includes('<td class="r">12%</td><td class="r">₹30.24</td>'));
  assert.ok(html.includes('<td>CGST</td><td class="r">₹22.55</td>'));
  assert.ok(html.includes('<td>SGST</td><td class="r">₹22.54</td>'));
  assert.ok(html.includes('Coupon Discount (SAVE10)</td><td class="r" style="color:#16a34a">-₹61.00</td>'));
  assert.ok(html.includes('Invoice Total</td><td class="r">₹594.09</td>'));
});

test('invoice #1002 SAVE10 figures match checkout', function () {
  const items = [
    item('Indrayani Basmati Rice 5kg', 640, 1, '1006', 5),
    item('Cold-Pressed Sunflower Oil 1L', 190, 2, '1512', 5)
  ];
  const result = calculate(items, 'SAVE10');

  assert.deepEqual(result.invoice, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: '-', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.equal(result.checkout.subtotal, 1020);
  assert.equal(result.checkout.discount, 102);
  assert.equal(result.checkout.tax, 45.9);
  assert.equal(result.checkout.total, 963.9);
});

test('invoice #1004 SAVE10 cap and GST figures match checkout', function () {
  const items = [item('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5)];
  const result = calculate(items, 'SAVE10');

  assert.deepEqual(result.invoice, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: '-', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.equal(result.checkout.subtotal, 2240);
  assert.equal(result.checkout.discount, 150);
  assert.equal(result.checkout.tax, 104.5);
  assert.equal(result.checkout.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout', function () {
  const items = [
    item('Assam CTC Masala Chai 250g', 140, 1, '0902', 18),
    item('Kokum Sherbet Concentrate 750ml', 180, 2, '2106', 18)
  ];
  const result = calculate(items, '');

  assert.deepEqual(result.invoice, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: '-', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: '-', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.equal(result.checkout.subtotal, 500);
  assert.equal(result.checkout.discount, 0);
  assert.equal(result.checkout.tax, 90);
  assert.equal(result.checkout.total, 590);
});
