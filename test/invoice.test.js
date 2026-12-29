const test = require('node:test');
const assert = require('node:assert');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, name, sku, price, qty, hsn, gstRate) {
  return { id, name, sku, price, qty, hsn, gstRate };
}

function assertCurrent(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    gstPercents: invoiceFigures.rows.map((row) => row.gstPercent),
  }, expectedInvoice);

  assert.deepStrictEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total,
  }, expectedCheckout);
}

test('CURRENT BEHAVIOUR: #1001 invoice uses supplied 5% and 12% rates without a coupon', () => {
  const items = [
    line(2, 'Unpolished Toor Dal 1kg', 'GRN-002', 165, 2, '0713', 5),
    line(6, 'A2 Gir Cow Ghee 500ml', 'DRY-001', 450, 1, '0405', 12),
  ];

  assertCurrent({ items, coupon: '' }, {
    subtotal: 780,
    discount: 0,
    tax: 70.5,
    cgst: 35.25,
    sgst: 35.25,
    total: 850.5,
    gstPercents: [5, 12],
  }, {
    subtotal: 780,
    discount: 0,
    tax: 70.5,
    total: 850.5,
  });
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 matches checkout discount before tax', () => {
  const items = [
    line(1, 'Indrayani Basmati Rice 5kg', 'GRN-001', 640, 1, '1006', 5),
    line(4, 'Cold-Pressed Sunflower Oil 1L', 'OIL-001', 190, 2, '1512', 5),
  ];

  assertCurrent({ items, coupon: 'SAVE10' }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    gstPercents: [5, 5],
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9,
  });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 applies the configured ₹150 cap before tax', () => {
  const items = [
    line(5, 'Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508', 5),
  ];

  assertCurrent({ items, coupon: 'SAVE10' }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    gstPercents: [5],
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5,
  });
});

test('CURRENT BEHAVIOUR: #1008 invoice and checkout agree for all-18% items without a coupon', () => {
  const items = [
    line(8, 'Assam CTC Masala Chai 250g', 'BEV-001', 140, 1, '0902', 18),
    line(12, 'Kokum Sherbet Concentrate 750ml', 'BEV-003', 180, 2, '2106', 18),
  ];

  assertCurrent({ items, coupon: '' }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    gstPercents: [18, 18],
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590,
  });
});

test('Invoice matches checkout for HSN slabs and capped coupons', () => {
  const cases = [
    {
      coupon: '',
      items: [
        line(2, 'Unpolished Toor Dal 1kg', 'GRN-002', 165, 2, '0713', 5),
        line(6, 'A2 Gir Cow Ghee 500ml', 'DRY-001', 450, 1, '0405', 12),
      ],
    },
    {
      coupon: 'SAVE10',
      items: [
        line(1, 'Indrayani Basmati Rice 5kg', 'GRN-001', 640, 1, '1006', 5),
        line(4, 'Cold-Pressed Sunflower Oil 1L', 'OIL-001', 190, 2, '1512', 5),
      ],
    },
    {
      coupon: 'SAVE10',
      items: [
        line(5, 'Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508', 5),
      ],
    },
    {
      coupon: '',
      items: [
        line(8, 'Assam CTC Masala Chai 250g', 'BEV-001', 140, 1, '0902', 18),
        line(12, 'Kokum Sherbet Concentrate 750ml', 'BEV-003', 180, 2, '2106', 18),
      ],
    },
  ];

  cases.forEach((order) => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map((row) => ({
        gstPercent: row.gstPercent,
        lineTax: row.lineTax,
      })),
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rows: checkoutFigures.lines.map((lineItem) => ({
        gstPercent: lineItem.gstPercent,
        lineTax: lineItem.tax,
      })),
    });
  });
});
