const test = require('node:test');
const assert = require('node:assert');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved order lines have HSN but no numeric gstRate. Null makes that explicit
// while keeping every field consumed by both calculations on the fixture.
function line(id, name, hsn, price, qty) {
  return { id, name, hsn, price, qty, gstRate: null };
}

function figures(id, items, coupon = '') {
  const order = { id, items, coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(items, coupon)
  };
}

test('#1001-style 5% and 12% HSN lines invoice at their checkout slabs', () => {
  const items = [
    line(2, '5% pulse line', '0713', 165, 2),
    line(7, '12% butter line', '0405', 140, 2)
  ];
  const { invoice: printed, checkout } = figures(1001, items);

  assert.deepStrictEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 610, discount: 0, tax: 50.1, total: 660.1 }
  );
  assert.deepStrictEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
    { subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1 }
  );
  assert.deepStrictEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 5, lineTax: 16.5 },
    { gstPercent: 12, lineTax: 33.6 }
  ]);
});

test('#1002-style SAVE10 invoice discounts before HSN tax', () => {
  const items = [
    line(1, '5% rice line', '1006', 640, 1),
    line(4, '5% oil line', '1512', 190, 2)
  ];
  const { invoice: printed, checkout } = figures(1002, items, 'SAVE10');

  assert.deepStrictEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  );
  assert.deepStrictEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
    { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
  assert.deepStrictEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 5, lineTax: 28.8 },
    { gstPercent: 5, lineTax: 17.1 }
  ]);
});

test('#1004-style SAVE10 invoice honors the 150 discount cap', () => {
  const items = [line(5, '5% groundnut oil line', '1508', 1120, 2)];
  const { invoice: printed, checkout } = figures(1004, items, 'SAVE10');

  assert.deepStrictEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  );
  assert.deepStrictEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
  assert.deepStrictEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 5, lineTax: 104.5 }
  ]);
});

test('CURRENT BEHAVIOUR: #1008-style 18% lines without coupon match checkout', () => {
  const items = [
    line(8, '18% tea line', '0902', 140, 1),
    line(12, '18% concentrate line', '2106', 180, 2)
  ];
  const { invoice: printed, checkout } = figures(1008, items);

  assert.deepStrictEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
      cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
  assert.deepStrictEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
  assert.deepStrictEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 18, lineTax: 25.2 },
    { gstPercent: 18, lineTax: 64.8 }
  ]);
});

test('invoice matches checkout for mixed HSN slabs and a capped SAVE10 coupon', () => {
  const items = [
    line(1, '5% rice line', '1006', 640, 2),
    line(7, '12% butter line', '0405', 260, 2),
    line(8, '18% tea line', '0902', 140, 2)
  ];
  const { invoice: printed, checkout } = figures(2001, items, 'SAVE10');

  assert.deepStrictEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
      cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total },
    { subtotal: 2080, discount: 150, tax: 164.05, cgst: 82.03, sgst: 82.02, total: 2094.05 }
  );
  assert.deepStrictEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
      cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total }
  );
  assert.deepStrictEqual(
    printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
    checkout.lines.map(({ gstPercent, tax }) => ({ gstPercent, lineTax: tax }))
  );

  const html = invoice.render({ id: 2001, items, coupon: 'SAVE10', total: checkout.total });
  assert.match(html, /5%<\/td><td class="r">₹59\.38/);
  assert.match(html, /12%<\/td><td class="r">₹57\.90/);
  assert.match(html, /18%<\/td><td class="r">₹46\.77/);
  assert.match(html, /Coupon Discount \(SAVE10\).*?-₹150\.00/);
  assert.match(html, /CGST \+ SGST \(Total GST\).*?₹164\.05/);
  assert.match(html, /Invoice Total.*?₹2094\.05/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('invoice follows checkout coupon eligibility and boundaries', () => {
  const cases = [
    { subtotal: 499.99, coupon: 'SAVE10', discount: 0, tax: 25, total: 524.99 },
    { subtotal: 500, coupon: ' save10 ', discount: 50, tax: 22.50, total: 472.50 },
    { subtotal: 1500, coupon: 'SAVE10', discount: 150, tax: 67.50, total: 1417.50 },
    { subtotal: 300, coupon: 'FLAT50', discount: 50, tax: 12.50, total: 262.50 },
    { subtotal: 1000, coupon: 'DIWALI20', discount: 0, tax: 50, total: 1050 },
    { subtotal: 1000, coupon: 'UNKNOWN', discount: 0, tax: 50, total: 1050 }
  ];

  for (const { subtotal, coupon, discount, tax, total } of cases) {
    const items = [line(1, 'Rice', '1006', subtotal, 1)];
    const { invoice: printed, checkout } = figures(2002, items, coupon);
    const expected = { subtotal, discount, tax, total };

    for (const [source, result] of Object.entries({ invoice: printed, checkout })) {
      assert.deepStrictEqual(
        { subtotal: result.subtotal, discount: result.discount, tax: result.tax, total: result.total },
        expected,
        `${source}: ${JSON.stringify(coupon)} on ${subtotal}`
      );
    }
  }
});

test('invoice preserves explicit GST rates, row metadata, and its input order', () => {
  const order = {
    id: 2003,
    items: [
      { id: 1, name: 'Zero-rated rice', sku: 'RICE', hsn: '1006', qty: 2, price: 100, gstRate: 0 },
      { id: 7, name: 'Butter', hsn: '0405', qty: 1, price: 100, gstRate: 0.05 }
    ]
  };
  const original = structuredClone(order);
  const expected = {
    subtotal: 300, discount: 0, tax: 5, cgst: 2.50, sgst: 2.50, total: 305,
    rows: [
      { name: 'Zero-rated rice', sku: 'RICE', hsn: '1006', qty: 2, price: 100, gstPercent: 0, line: 200, lineTax: 0 },
      { name: 'Butter', sku: '-', hsn: '0405', qty: 1, price: 100, gstPercent: 5, line: 100, lineTax: 5 }
    ]
  };

  assert.deepStrictEqual(invoice.computeInvoiceFigures(order), expected);
  assert.deepStrictEqual(invoice.computeInvoiceFigures(order), expected);
  assert.deepStrictEqual(order, original);
});

test('printable invoice still warns when the recorded total differs', () => {
  const items = [line(1, 'Rice', '1006', 100, 1)];
  const html = invoice.render({ id: 2004, items, total: 104.99 });

  assert.match(html, /Invoice Total.*?₹105\.00/);
  assert.match(html, /Accountant Reconciliation Notice/);
  assert.match(html, /differs from Order Ledger recorded total \(₹104\.99\) by \+₹0\.01/);
});
