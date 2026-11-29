const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function characterize(order) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);
  return { invoiceFigures, pricingFigures };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses item GST rates when there is no coupon', function () {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 500, qty: 1, gstRate: 12 }
    ]
  };

  const { invoiceFigures, pricingFigures } = characterize(order);
  assert.deepEqual(invoiceFigures, {
    subtotal: 1140,
    discount: 0,
    tax: 92,
    cgst: 46,
    sgst: 46,
    total: 1232,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 60 }
    ]
  });
  assert.equal(pricingFigures.tax, 92);
  assert.equal(pricingFigures.total, 1232);
});

test('#1002 SAVE10 uses the checkout discount before tax', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 200, qty: 1, gstRate: 5 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 400, qty: 1, gstRate: 12 }
    ]
  };

  const { invoiceFigures, pricingFigures } = characterize(order);
  assert.equal(invoiceFigures.subtotal, 600);
  assert.equal(invoiceFigures.tax, 52.2);
  assert.equal(invoiceFigures.discount, 60);
  assert.equal(invoiceFigures.total, 592.2);
  assert.equal(invoiceFigures.cgst, 26.1);
  assert.equal(invoiceFigures.sgst, 26.1);
  assert.equal(pricingFigures.discount, 60);
  assert.equal(pricingFigures.tax, 52.2);
  assert.equal(pricingFigures.total, 592.2);
});

test('#1004 SAVE10 respects the ₹150 cap on ₹2,240', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 1000, qty: 1, gstRate: 5 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 1240, qty: 1, gstRate: 12 }
    ]
  };

  const { invoiceFigures, pricingFigures } = characterize(order);
  assert.equal(invoiceFigures.subtotal, 2240);
  assert.equal(invoiceFigures.tax, 185.49);
  assert.equal(invoiceFigures.discount, 150);
  assert.equal(invoiceFigures.total, 2275.49);
  assert.equal(pricingFigures.discount, 150);
  assert.equal(pricingFigures.tax, 185.49);
  assert.equal(pricingFigures.total, 2275.49);
});

test('CURRENT BEHAVIOUR: #1008 all-18% invoice matches pricing without a coupon', function () {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 250, qty: 2, gstRate: 18 }
    ]
  };

  const { invoiceFigures, pricingFigures } = characterize(order);
  assert.deepEqual(invoiceFigures, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 2, price: 250, gstPercent: 18, line: 500, lineTax: 90 }
    ]
  });
  assert.equal(pricingFigures.tax, 90);
  assert.equal(pricingFigures.total, 590);
});

test('#1004 invoice matches checkout HSN GST and capped pre-tax discount', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ]
  };

  const { invoiceFigures, pricingFigures } = characterize(order);
  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      {
        name: 'Cold-Pressed Groundnut Oil 5L',
        sku: 'OIL-002',
        hsn: '1508',
        qty: 2,
        price: 1120,
        gstPercent: 5,
        line: 2240,
        lineTax: 104.5
      }
    ]
  });
  assert.equal(pricingFigures.subtotal, 2240);
  assert.equal(pricingFigures.discount, 150);
  assert.equal(pricingFigures.tax, 104.5);
  assert.equal(pricingFigures.total, 2194.5);
});
