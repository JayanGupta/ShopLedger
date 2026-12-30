const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    // Actual data/db.json #1001 uses HSN 0902 (18%) tea and 0713 (5%) dal.
    // The workshop note describing a 5%/12% pair does not match this stored fixture.
    name: 'FIXED BEHAVIOUR: #1001 invoice uses the HSN slabs for both lines',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
      { name: 'Unpolished Toor Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
    ],
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5], lineTax: [50.4, 16.5] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9, gst: [18, 5], lineTax: [50.4, 16.5] }
  },
  {
    name: 'FIXED BEHAVIOUR: #1002 invoice applies SAVE10 before HSN GST',
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Cold-Pressed Sunflower Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
    ],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5], lineTax: [28.8, 17.1] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, gst: [5, 5], lineTax: [28.8, 17.1] }
  },
  {
    name: 'FIXED BEHAVIOUR: #1004 invoice applies the SAVE10 maximum discount before GST',
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, gst: [5], lineTax: [104.5] }
  },
  {
    name: 'FIXED BEHAVIOUR: #1008 all-18-percent lines still match checkout without coupon',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
      { name: 'Kokum Sherbet Concentrate', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
    ],
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18], lineTax: [25.2, 64.8] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590, gst: [18, 18], lineTax: [25.2, 64.8] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const order = { items: scenario.items, coupon: scenario.coupon };
    const actualInvoice = invoice.computeInvoiceFigures(order);
    const actualCheckout = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, actualInvoice[key]])),
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, scenario.invoice[key]]))
    );
    assert.deepEqual(actualInvoice.rows.map(row => row.gstPercent), scenario.invoice.gst);
    assert.deepEqual(actualInvoice.rows.map(row => row.lineTax), scenario.invoice.lineTax);
    assert.deepEqual(
      { subtotal: actualCheckout.subtotal, discount: actualCheckout.discount, tax: actualCheckout.tax, total: actualCheckout.total },
      {
        subtotal: scenario.checkout.subtotal,
        discount: scenario.checkout.discount,
        tax: scenario.checkout.tax,
        total: scenario.checkout.total
      }
    );
    assert.deepEqual(actualCheckout.lines.map(line => line.gstPercent), scenario.checkout.gst);
    assert.deepEqual(actualCheckout.lines.map(line => line.tax), scenario.checkout.lineTax);
  });
}

test('INVOICE MATCH: invoice figures and HSN rates equal checkout for all ticket orders', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gst: invoiceFigures.rows.map(row => row.gstPercent),
        lineTax: invoiceFigures.rows.map(row => row.lineTax)
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total,
        gst: checkoutFigures.lines.map(line => line.gstPercent),
        lineTax: checkoutFigures.lines.map(line => line.tax)
      },
      scenario.name
    );
  }
});

test('INVOICE MATCH: mixed 5% and 12% HSN items without coupon', () => {
  const items = [
    { name: 'Indrayani Basmati Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
    { name: 'A2 Gir Cow Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
  ];
  const invoiceFigures = invoice.computeInvoiceFigures({ items, coupon: '' });
  const checkoutFigures = pricing.computeTotals(items, '');

  const expected = {
    subtotal: 1090,
    discount: 0,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176,
    gst: [5, 12],
    lineTax: [32, 54]
  };
  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    gst: invoiceFigures.rows.map(row => row.gstPercent),
    lineTax: invoiceFigures.rows.map(row => row.lineTax)
  }, expected);
  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    gst: checkoutFigures.lines.map(line => line.gstPercent),
    lineTax: checkoutFigures.lines.map(line => line.tax)
  }, expected);
});

test('INVOICE ROUNDING: multi-line WELCOME discount matches explicit checkout figures', () => {
  const items = [
    { name: 'Rice', sku: 'R', hsn: '1006', price: 19.99, qty: 1 },
    { name: 'Ghee', sku: 'G', hsn: '0405', price: 7.77, qty: 1 },
    { name: 'Tea', sku: 'T', hsn: '0902', price: 3.33, qty: 1 }
  ];
  const order = {
    id: 9001,
    date: '01/04/2022',
    customer: 'In-memory',
    paymentMode: 'cash',
    status: 'completed',
    coupon: 'WELCOME',
    total: 31.95,
    items
  };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(items, 'WELCOME');
  const expected = {
    subtotal: 31.09,
    discount: 1.55,
    tax: 2.41,
    cgst: 1.21,
    sgst: 1.2,
    total: 31.95,
    gst: [5, 12, 18],
    lineTax: [0.95, 0.89, 0.57]
  };

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    gst: invoiceFigures.rows.map(row => row.gstPercent),
    lineTax: invoiceFigures.rows.map(row => row.lineTax)
  }, expected);
  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    gst: checkoutFigures.lines.map(line => line.gstPercent),
    lineTax: checkoutFigures.lines.map(line => line.tax)
  }, expected);
  assert.deepEqual(checkoutFigures.lines.map(line => ({
    discount: line.discount,
    taxable: line.taxable
  })), [
    { discount: 1, taxable: 18.99 },
    { discount: 0.39, taxable: 7.38 },
    { discount: 0.17, taxable: 3.16 }
  ]);
  assert.equal(checkoutFigures.lines.reduce((sum, line) => sum + line.discount, 0), 1.56);

  const html = invoice.render(order);
  assert.match(html, /<td class="r">5%<\/td><td class="r">₹0\.95<\/td>/);
  assert.match(html, /<td class="r">12%<\/td><td class="r">₹0\.89<\/td>/);
  assert.match(html, /<td class="r">18%<\/td><td class="r">₹0\.57<\/td>/);
  assert.match(html, /Gross Subtotal<\/td><td class="r">₹31\.09<\/td>/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹2\.41<\/td>/);
  assert.match(html, /Coupon Discount \(WELCOME\).*?-₹1\.55<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹31\.95<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
