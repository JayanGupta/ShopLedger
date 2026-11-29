const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('Invoice matches checkout for mixed HSN slabs and capped SAVE10 before GST', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 112, qty: 10, hsn: '1006' },
      { name: 'Ghee', price: 280, qty: 4, hsn: '0405' }
    ]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  assert.equal(checkout.discount, 150);
  const figures = invoice.computeInvoiceFigures(order);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[field], checkout[field], field);
  }
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(figures.rows.map(row => row.lineTax), [52.25, 125.4]);
  assert.deepEqual(figures.rows.map(row => row.line), [1045, 1045]);
  const html = invoice.render({ ...order, total: checkout.total });
  assert.ok(!html.includes('Accountant Reconciliation Notice'));
  assert.ok(html.includes('177.65'));
  assert.ok(html.includes('2267.65'));
  assert.ok(html.includes('Line Taxable'));
  assert.ok(html.includes('1045.00'));
  assert.ok(html.includes('Promo Applied:</strong><br>SAVE10'));
  for (const coupon of ['DIWALI20', 'INVALID']) {
    const noDiscountHtml = invoice.render({ ...order, coupon });
    assert.ok(noDiscountHtml.includes('Promo Applied:</strong><br>None'));
  }
  const belowMinimumHtml = invoice.render({
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 100, qty: 1, hsn: '1006' }]
  });
  assert.ok(belowMinimumHtml.includes('Promo Applied:</strong><br>None'));
});

// Synthetic orders modelled on the requested scenarios, never loaded from disk.
// Missing gstRate models HSN-only lines; explicit gstRate values use percentages.
const cases = [
  {
    name: '#1001 HSN-only 5% and 12% items use checkout slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
        { name: 'Ghee', price: 200, qty: 2, hsn: '0405' }
      ]
    },
    expectedInvoice: {
      subtotal: 600, discount: 0, tax: 58,
      cgst: 29, sgst: 29, total: 658,
      rows: [
        { name: 'Rice', sku: '-', hsn: '1006', qty: 2, price: 100,
          gstPercent: 5, line: 200, lineTax: 10 },
        { name: 'Ghee', sku: '-', hsn: '0405', qty: 2, price: 200,
          gstPercent: 12, line: 400, lineTax: 48 }
      ]
    },
    expectedCheckout: {
      subtotal: 600, discount: 0, taxable: 600,
      tax: 58, cgst: 29, sgst: 29, total: 658
    }
  },
  {
    name: '#1002 SAVE10 reduces taxable values before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
        { name: 'Ghee', price: 200, qty: 2, hsn: '0405', gstRate: 12 }
      ]
    },
    expectedInvoice: {
      subtotal: 600, discount: 60, tax: 52.2,
      cgst: 26.1, sgst: 26.1, total: 592.2,
      rows: [
        { name: 'Rice', sku: '-', hsn: '1006', qty: 2, price: 100,
          gstPercent: 5, line: 180, lineTax: 9 },
        { name: 'Ghee', sku: '-', hsn: '0405', qty: 2, price: 200,
          gstPercent: 12, line: 360, lineTax: 43.2 }
      ]
    },
    expectedCheckout: {
      subtotal: 600, discount: 60, taxable: 540,
      tax: 52.2, cgst: 26.1, sgst: 26.1, total: 592.2
    }
  },
  {
    name: '#1004 SAVE10 on 2240 respects the 150 discount cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Groundnut oil', price: 560, qty: 4, hsn: '1508' }
      ]
    },
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5,
      cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { name: 'Groundnut oil', sku: '-', hsn: '1508', qty: 4, price: 560,
          gstPercent: 5, line: 2090, lineTax: 104.5 }
      ]
    },
    expectedCheckout: {
      subtotal: 2240, discount: 150, taxable: 2090,
      tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% items without a coupon match checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
        { name: 'Coffee', price: 150, qty: 2, hsn: '0901' }
      ]
    },
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90,
      cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Tea', sku: '-', hsn: '0902', qty: 2, price: 100,
          gstPercent: 18, line: 200, lineTax: 36 },
        { name: 'Coffee', sku: '-', hsn: '0901', qty: 2, price: 150,
          gstPercent: 18, line: 300, lineTax: 54 }
      ]
    },
    expectedCheckout: {
      subtotal: 500, discount: 0, taxable: 500,
      tax: 90, cgst: 45, sgst: 45, total: 590
    }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const figures = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    // Pin every invoice field, including line rates and line tax.
    assert.deepEqual(figures, scenario.expectedInvoice);
    const { lines, ...checkoutTotals } = checkout;
    assert.equal(lines.length, scenario.order.items.length);
    assert.deepEqual(checkoutTotals, scenario.expectedCheckout);
  });
}
