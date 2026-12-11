const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function figures(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total,
    rows: result.rows.map(function (row) {
      return {
        name: row.name,
        gstPercent: row.gstPercent,
        line: row.line,
        lineTax: row.lineTax
      };
    })
  };
}

function checkoutFigures(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total,
    rows: result.lines.map(function (line) {
      return {
        name: line.name,
        gstPercent: line.gstPercent,
        line: line.gross,
        lineTax: line.tax
      };
    })
  };
}

const cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      item('Rice', 100, 2, '1006', 5),
      item('Ghee', 100, 1, '0405', 12)
    ],
    invoice: {
      subtotal: 300,
      discount: 0,
      tax: 22,
      cgst: 11,
      sgst: 11,
      total: 322,
      rows: [
        { name: 'Rice', gstPercent: 5, line: 200, lineTax: 10 },
        { name: 'Ghee', gstPercent: 12, line: 100, lineTax: 12 }
      ]
    },
    checkout: { subtotal: 300, discount: 0, tax: 22, total: 322 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item('Rice', 500, 1, '1006', 5),
      item('Tea', 520, 1, '0902', 18)
    ],
    invoice: {
      subtotal: 1020,
      discount: 102,
      tax: 106.74,
      cgst: 53.37,
      sgst: 53.37,
      total: 1024.74,
      rows: [
        { name: 'Rice', gstPercent: 5, line: 500, lineTax: 22.5 },
        { name: 'Tea', gstPercent: 18, line: 520, lineTax: 84.24 }
      ]
    },
    checkout: { subtotal: 1020, discount: 102, tax: 106.74, total: 1024.74 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      item('Rice', 1000, 1, '1006', 5),
      item('Ghee', 640, 1, '0405', 12),
      item('Tea', 600, 1, '0902', 18)
    ],
    invoice: {
      subtotal: 2240,
      discount: 150,
      tax: 219.08,
      cgst: 109.54,
      sgst: 109.54,
      total: 2309.08,
      rows: [
        { name: 'Rice', gstPercent: 5, line: 1000, lineTax: 46.65 },
        { name: 'Ghee', gstPercent: 12, line: 640, lineTax: 71.66 },
        { name: 'Tea', gstPercent: 18, line: 600, lineTax: 100.77 }
      ]
    },
    checkout: { subtotal: 2240, discount: 150, tax: 219.08, total: 2309.08 }
  },
  {
    id: 1008,
    coupon: '',
    items: [item('Tea', 500, 1, '0902', 18)],
    invoice: {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rows: [{ name: 'Tea', gstPercent: 18, line: 500, lineTax: 90 }]
    },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(`FIXED BEHAVIOUR: order #${scenario.id} with ${scenario.coupon || 'no coupon'}`, function () {
    const order = { id: scenario.id, items: scenario.items, coupon: scenario.coupon };
    const invoiceResult = invoice.computeInvoiceFigures(order);
    const checkoutResult = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(figures(invoiceResult), scenario.invoice);
    assert.deepEqual(
      {
        subtotal: checkoutResult.subtotal,
        discount: checkoutResult.discount,
        tax: checkoutResult.tax,
        total: checkoutResult.total
      },
      scenario.checkout
    );
  });
}

test('CORRECT BEHAVIOUR: invoice GST and totals match checkout for every sample order', function () {
  for (const scenario of cases) {
    const order = { id: scenario.id, items: scenario.items, coupon: scenario.coupon };
    const invoiceResult = invoice.computeInvoiceFigures(order);
    const checkoutResult = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      figures(invoiceResult),
      checkoutFigures(checkoutResult),
      `order #${scenario.id}`
    );
  }
});
