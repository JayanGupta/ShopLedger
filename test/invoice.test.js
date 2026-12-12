const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function amounts(figures) {
  const { discount, tax, total } = figures;
  return { discount, tax, total };
}

test('Mixed HSN sale with SAVE10 matches the billed total and discounted line taxes', () => {
  const items = [
    { name: 'Rice', hsn: '1006', price: 300, qty: 1 },
    { name: 'Ghee', hsn: '0405', price: 200, qty: 1 }
  ];
  const billed = pricing.computeTotals(items, 'SAVE10');
  assert.deepEqual(amounts(billed), { discount: 50, tax: 35.10, total: 485.10 });
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual(printed.rows.map(row => row.lineTax), [13.50, 21.60]);
  assert.equal(printed.cgst, 17.55);
  assert.equal(printed.sgst, 17.55);
});

test('No coupon: an explicit 5% rate splits an odd paise of GST', () => {
  const items = [{ name: 'Rice', price: 10.10, qty: 2, gstRate: 5 }];
  const figures = invoice.computeInvoiceFigures({ items });
  assert.equal(figures.subtotal, 20.20);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 1.01);
  assert.equal(figures.cgst, 0.51);
  assert.equal(figures.sgst, 0.50);
  assert.deepEqual(amounts(figures), { discount: 0, tax: 1.01, total: 21.21 });
});

test('No coupon: invoice uses the saved HSN codes for 5% and 12% GST', () => {
  const items = [
    { name: 'Rice', hsn: '1006', price: 100, qty: 1 },
    { name: 'Ghee', hsn: '0405', price: 100, qty: 1 }
  ];
  const billed = pricing.computeTotals(items, '');
  const order = { id: 1, items, tax: billed.tax, total: billed.total };
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(amounts(billed), { discount: 0, tax: 17, total: 217 });
  assert.deepEqual(amounts(printed), { discount: 0, tax: 17, total: 217 });
  assert.deepEqual(printed.rows.map(row => row.gstPercent), [5, 12]);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
  assert.match(invoice.render({ ...order, total: 216 }), /recorded total \(₹216\.00\) by \+₹1\.00/);
});

test('SAVE10 discounts the pre-tax subtotal', () => {
  const items = [{ price: 500, qty: 1, gstRate: 18 }];
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  const billed = pricing.computeTotals(items, 'SAVE10');
  assert.deepEqual(amounts(printed), { discount: 50, tax: 81, total: 531 });
  assert.deepEqual(amounts(billed), { discount: 50, tax: 81, total: 531 });
});

test('SAVE10 respects its 150 rupee discount cap', () => {
  const items = [{ price: 2000, qty: 1, gstRate: 18 }];
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  const billed = pricing.computeTotals(items, 'SAVE10');
  assert.deepEqual(amounts(printed), { discount: 150, tax: 333, total: 2183 });
  assert.deepEqual(amounts(billed), { discount: 150, tax: 333, total: 2183 });
});

test('FLAT50 reduces the amount subject to GST', () => {
  const items = [{ price: 300, qty: 1, gstRate: 18 }];
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'FLAT50' });
  const billed = pricing.computeTotals(items, 'FLAT50');
  assert.deepEqual(amounts(printed), { discount: 50, tax: 45, total: 295 });
  assert.deepEqual(amounts(billed), { discount: 50, tax: 45, total: 295 });
});

test('An explicit zero GST rate is preserved', () => {
  const items = [{ price: 100, qty: 1, gstRate: 0 }];
  assert.equal(invoice.computeInvoiceFigures({ items }).tax, 0);
  assert.equal(pricing.computeTotals(items, '').tax, 0);
});

test('A decimal GST rate of 0.05 means 5%', () => {
  const items = [{ price: 100, qty: 1, gstRate: 0.05 }];
  const printed = invoice.computeInvoiceFigures({ items });
  assert.equal(printed.tax, 5);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(pricing.computeTotals(items, '').tax, 5);
});

test('Previously correct 18% sale without a coupon still prints the billed amounts', () => {
  const order = {
    id: 8,
    items: [{ name: 'Tea', hsn: '0902', price: 250, qty: 2 }],
    coupon: '',
    tax: 90,
    total: 590
  };
  const html = invoice.render(order);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹90\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹590\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('Reprinting a saved sale after DIWALI20 expires preserves the billed amounts', () => {
  const order = {
    id: 31, coupon: 'DIWALI20',
    items: [{ name: 'Tea', hsn: '0902', price: 1000, qty: 1 }],
    subtotal: 1000, discount: 200, tax: 144, total: 944
  };
  assert.deepEqual(amounts(invoice.computeInvoiceFigures(order)), { discount: 200, tax: 144, total: 944 });
  const html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹944\.00/);
  assert.match(html, /-₹200\.00/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹144\.00/);
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.rows[0].lineTax, 144);
  assert.deepEqual([figures.cgst, figures.sgst], [72, 72]);
  const audit = require('../lib/reports').getGstReconciliation({ orders: [order] });
  assert.equal(audit.mismatchCount, 1);
  assert.equal(audit.totalDelta, 236);
});

test('Historical mixed-rate GST is preserved without guessing its line allocations', () => {
  const order = {
    id: 32, items: [
      { name: 'Rice', price: 100, qty: 1, hsn: '1006' },
      { name: 'Tea', price: 100, qty: 1, hsn: '0902' }
    ],
    coupon: '', subtotal: 200, discount: 0, tax: 12.01, total: 212.01
  };
  const figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual(amounts(figures), { discount: 0, tax: 12.01, total: 212.01 });
  assert.deepEqual([figures.cgst, figures.sgst], [6.01, 6]);
  assert.deepEqual(figures.rows.map(row => row.lineTax), [null, null]);
  assert.match(invoice.render(order), /Reference GST %/);
});

test('Partial saved orders preserve recorded zero amounts and mark missing figures unavailable', () => {
  const order = {
    id: 33, coupon: 'SAVE10', items: [{ price: 500, qty: 1, hsn: '0902' }],
    discount: 0, tax: 0
  };
  const html = invoice.render(order);
  assert.match(html, /Gross Subtotal<\/td><td class="r">₹500\.00/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹0\.00/);
  assert.match(html, /-₹0\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">Unavailable/);
  assert.doesNotMatch(html, /NaN|undefined/);
});
