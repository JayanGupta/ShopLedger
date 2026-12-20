const { test } = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(price, qty, hsn) {
  return { price, qty, hsn, gstRate: null };
}

function characterize(order, expected) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(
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
    expected.invoice
  );

  assert.deepStrictEqual(
    {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    },
    expected.checkout
  );
}

test('CURRENT BEHAVIOUR: #1001 follows checkout HSN rates and totals', () => {
  characterize(
    { id: 1001, items: [line(140, 2, '0902'), line(165, 2, '0713')], coupon: '' },
    {
      invoice: {
        subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45,
        total: 676.9, gstPercents: [18, 5], lineTaxes: [50.4, 16.5]
      },
      checkout: {
        subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45,
        total: 676.9
      }
    }
  );
});

test('CURRENT BEHAVIOUR: #1002 applies the capped pre-tax SAVE10 discount and HSN rates', () => {
  characterize(
    { id: 1002, items: [line(640, 1, '1006'), line(190, 2, '1512')], coupon: 'SAVE10' },
    {
      invoice: {
        subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95,
        total: 963.9, gstPercents: [5, 5], lineTaxes: [28.8, 17.1]
      },
      checkout: {
        subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95,
        total: 963.9
      }
    }
  );
});

test('CURRENT BEHAVIOUR: #1004 applies the SAVE10 ₹150 cap and the 5% HSN rate', () => {
  characterize(
    { id: 1004, items: [line(1120, 2, '1508')], coupon: 'SAVE10' },
    {
      invoice: {
        subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25,
        total: 2194.5, gstPercents: [5], lineTaxes: [104.5]
      },
      checkout: {
        subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25,
        total: 2194.5
      }
    }
  );
});

test('CURRENT BEHAVIOUR: #1008 matches checkout when every line is already in the 18% slab', () => {
  characterize(
    { id: 1008, items: [line(140, 1, '0902'), line(180, 2, '2106')], coupon: '' },
    {
      invoice: {
        subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45,
        total: 590, gstPercents: [18, 18], lineTaxes: [25.2, 64.8]
      },
      checkout: {
        subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45,
        total: 590
      }
    }
  );
});

test('Invoice uses the same HSN GST slabs and capped pre-tax coupon discount as checkout', () => {
  const cases = [
    { items: [line(140, 2, '0902'), line(165, 2, '0713')], coupon: '' },
    { items: [line(640, 1, '1006'), line(190, 2, '1512')], coupon: 'SAVE10' },
    { items: [line(1120, 2, '1508')], coupon: 'SAVE10' },
    { items: [line(140, 1, '0902'), line(180, 2, '2106')], coupon: '' }
  ];

  for (const order of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(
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
        gstPercents: checkoutFigures.lines.map((lineItem) => lineItem.gstPercent),
        lineTaxes: checkoutFigures.lines.map((lineItem) => lineItem.tax)
      }
    );
  }
});
