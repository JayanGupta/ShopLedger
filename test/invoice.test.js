'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, sku, price, qty, hsn, gstRate) {
  return { name, sku, price, qty, hsn, gstRate };
}

function characterize(orderId, items, coupon, expectedInvoice, expectedCheckout) {
  const order = { id: orderId, coupon, items };
  const checkout = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(checkout.subtotal, expectedCheckout.subtotal);
  assert.equal(checkout.discount, expectedCheckout.discount);
  assert.equal(checkout.tax, expectedCheckout.tax);
  assert.equal(checkout.total, expectedCheckout.total);

  assert.deepEqual(printed, expectedInvoice);
}

test('FIXED BEHAVIOUR: order #1001 mixed 5% and 12% items without a coupon', function () {
  const items = [
    item('Rice', 'RICE-1006', 100, 2, '1006', 5),
    item('Ghee', 'GHEE-0405', 200, 1, '0405', 12)
  ];

  characterize(1001, items, '', {
    subtotal: 400,
    discount: 0,
    tax: 34,
    cgst: 17,
    sgst: 17,
    total: 434,
    rows: [
      { name: 'Rice', sku: 'RICE-1006', hsn: '1006', qty: 2, price: 100, gstPercent: 5, line: 200, lineTax: 10 },
      { name: 'Ghee', sku: 'GHEE-0405', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 24 }
    ]
  }, { subtotal: 400, discount: 0, tax: 34, total: 434 });
});

test('FIXED BEHAVIOUR: order #1002 SAVE10 below the cap on mixed slabs', function () {
  const items = [
    item('Rice', 'RICE-1006', 200, 1, '1006', 5),
    item('Ghee', 'GHEE-0405', 400, 1, '0405', 12)
  ];

  characterize(1002, items, 'SAVE10', {
    subtotal: 600,
    discount: 60,
    tax: 52.2,
    cgst: 26.1,
    sgst: 26.1,
    total: 592.2,
    rows: [
      { name: 'Rice', sku: 'RICE-1006', hsn: '1006', qty: 1, price: 200, gstPercent: 5, line: 200, lineTax: 9 },
      { name: 'Ghee', sku: 'GHEE-0405', hsn: '0405', qty: 1, price: 400, gstPercent: 12, line: 400, lineTax: 43.2 }
    ]
  }, { subtotal: 600, discount: 60, tax: 52.2, total: 592.2 });
});

test('FIXED BEHAVIOUR: order #1004 SAVE10 applies the ₹150 discount cap', function () {
  const items = [
    item('Rice', 'RICE-1006', 1000, 1, '1006', 5),
    item('Ghee', 'GHEE-0405', 1240, 1, '0405', 12)
  ];

  characterize(1004, items, 'SAVE10', {
    subtotal: 2240,
    discount: 150,
    tax: 185.49,
    cgst: 92.75,
    sgst: 92.74,
    total: 2275.49,
    rows: [
      { name: 'Rice', sku: 'RICE-1006', hsn: '1006', qty: 1, price: 1000, gstPercent: 5, line: 1000, lineTax: 46.65 },
      { name: 'Ghee', sku: 'GHEE-0405', hsn: '0405', qty: 1, price: 1240, gstPercent: 12, line: 1240, lineTax: 138.84 }
    ]
  }, { subtotal: 2240, discount: 150, tax: 185.49, total: 2275.49 });
});

test('FIXED BEHAVIOUR: order #1008 all 18% items without a coupon', function () {
  const items = [
    item('Tea', 'TEA-0902', 250, 2, '0902', 18)
  ];

  characterize(1008, items, '', {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Tea', sku: 'TEA-0902', hsn: '0902', qty: 2, price: 250, gstPercent: 18, line: 500, lineTax: 90 }
    ]
  }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('REGRESSION: invoice totals and per-line GST match checkout pricing', function () {
  const cases = [
    {
      id: 1001,
      coupon: '',
      items: [
        item('Rice', 'RICE-1006', 100, 2, '1006', 5),
        item('Ghee', 'GHEE-0405', 200, 1, '0405', 12)
      ]
    },
    {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        item('Rice', 'RICE-1006', 200, 1, '1006', 5),
        item('Ghee', 'GHEE-0405', 400, 1, '0405', 12)
      ]
    },
    {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        item('Rice', 'RICE-1006', 1000, 1, '1006', 5),
        item('Ghee', 'GHEE-0405', 1240, 1, '0405', 12)
      ]
    },
    {
      id: 1008,
      coupon: '',
      items: [item('Tea', 'TEA-0902', 250, 2, '0902', 18)]
    }
  ];

  cases.forEach(function (example) {
    const checkout = pricing.computeTotals(example.items, example.coupon);
    const printed = invoice.computeInvoiceFigures({
      id: example.id,
      coupon: example.coupon,
      items: example.items
    });

    assert.equal(printed.subtotal, checkout.subtotal, 'order #' + example.id + ' subtotal');
    assert.equal(printed.discount, checkout.discount, 'order #' + example.id + ' discount');
    assert.equal(printed.tax, checkout.tax, 'order #' + example.id + ' GST');
    assert.equal(printed.total, checkout.total, 'order #' + example.id + ' total');
    assert.deepEqual(printed.rows.map(function (row) { return row.lineTax; }),
      checkout.lines.map(function (line) { return line.tax; }),
      'order #' + example.id + ' line GST');
  });
});
