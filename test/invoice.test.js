const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn) {
  return { name, sku: name.toUpperCase(), price, qty, hsn, gstRate: undefined };
}

const orders = [
  {
    id: 1001,
    coupon: '',
    items: [line('Rice', 640, 1, '1006'), line('Ghee', 450, 1, '0405')],
    expected: {
      subtotal: 1090,
      discount: 0,
      tax: 86,
      cgst: 43,
      sgst: 43,
      total: 1176,
      gstPercents: [5, 12],
      lineTaxes: [32, 54]
    }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [line('Rice', 500, 1, '1006'), line('Tea', 500, 1, '0902')],
    expected: {
      subtotal: 1000,
      discount: 100,
      tax: 103.5,
      cgst: 51.75,
      sgst: 51.75,
      total: 1003.5,
      gstPercents: [5, 18],
      lineTaxes: [22.5, 81]
    }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [line('Rice', 1120, 1, '1006'), line('Tea', 1120, 1, '0902')],
    expected: {
      subtotal: 2240,
      discount: 150,
      tax: 240.35,
      cgst: 120.18,
      sgst: 120.17,
      total: 2330.35,
      gstPercents: [5, 18],
      lineTaxes: [52.25, 188.1]
    }
  },
  {
    id: 1008,
    coupon: '',
    items: [line('Tea', 140, 1, '0902'), line('Coffee', 310, 1, '0901')],
    expected: {
      subtotal: 450,
      discount: 0,
      tax: 81,
      cgst: 40.5,
      sgst: 40.5,
      total: 531,
      gstPercents: [18, 18],
      lineTaxes: [25.2, 55.8]
    }
  }
];

for (const sample of orders) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${sample.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(sample);
    const checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gstPercents: invoiceFigures.rows.map((row) => row.gstPercent),
        lineTaxes: invoiceFigures.rows.map((row) => row.lineTax)
      },
      sample.expected
    );
    assert.equal(typeof checkoutFigures.total, 'number');
    assert.equal(typeof checkoutFigures.tax, 'number');
  });

  test(`CORRECT BEHAVIOUR: invoice matches checkout for order #${sample.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(sample);
    const checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gstPercents: invoiceFigures.rows.map((row) => row.gstPercent),
        lineTaxes: invoiceFigures.rows.map((row) => row.lineTax)
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total,
        gstPercents: checkoutFigures.lines.map((row) => row.gstPercent),
        lineTaxes: checkoutFigures.lines.map((row) => row.tax)
      }
    );
  });
}
