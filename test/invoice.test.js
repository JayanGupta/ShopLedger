var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function line(id, sku, name, hsn, gstRate, price, qty) {
  return {
    id: id,
    sku: sku,
    name: name,
    hsn: hsn,
    gstRate: gstRate,
    price: price,
    qty: qty
  };
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items have matching invoice and billed figures', function () {
  var items = [
    line(2, 'GRN-002', 'Unpolished Toor Dal 1kg', '0713', 5, 165, 2),
    line(7, 'DRY-002', 'Pasteurized Table Butter 500g', '0405', 12, 140, 2)
  ];
  var order = { id: 1001, coupon: '', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billedFigures = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 610,
    discount: 0,
    tax: 50.1,
    cgst: 25.05,
    sgst: 25.05,
    total: 660.1,
    rows: [
      {
        name: 'Unpolished Toor Dal 1kg',
        sku: 'GRN-002',
        hsn: '0713',
        qty: 2,
        price: 165,
        gstPercent: 5,
        line: 330,
        lineTax: 16.5
      },
      {
        name: 'Pasteurized Table Butter 500g',
        sku: 'DRY-002',
        hsn: '0405',
        qty: 2,
        price: 140,
        gstPercent: 12,
        line: 280,
        lineTax: 33.6
      }
    ]
  });
  assert.equal(invoiceFigures.tax, billedFigures.tax);
  assert.equal(invoiceFigures.total, billedFigures.total);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 applies its discount before GST', function () {
  var items = [
    line(1, 'GRN-001', 'Indrayani Basmati Rice 5kg', '1006', 5, 640, 1),
    line(4, 'OIL-001', 'Cold-Pressed Sunflower Oil 1L', '1512', 5, 190, 2)
  ];
  var order = { id: 1002, coupon: 'SAVE10', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billedFigures = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      {
        name: 'Indrayani Basmati Rice 5kg',
        sku: 'GRN-001',
        hsn: '1006',
        qty: 1,
        price: 640,
        gstPercent: 5,
        line: 640,
        lineTax: 28.8
      },
      {
        name: 'Cold-Pressed Sunflower Oil 1L',
        sku: 'OIL-001',
        hsn: '1512',
        qty: 2,
        price: 190,
        gstPercent: 5,
        line: 380,
        lineTax: 17.1
      }
    ]
  });
  assert.equal(billedFigures.discount, 102);
  assert.equal(billedFigures.tax, 45.9);
  assert.equal(invoiceFigures.total, billedFigures.total);
});

test('CURRENT BEHAVIOUR: #1004 invoice applies the SAVE10 cap before GST', function () {
  var items = [
    line(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', '1508', 5, 1120, 2)
  ];
  var order = { id: 1004, coupon: 'SAVE10', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billedFigures = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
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
  assert.equal(billedFigures.discount, 150);
  assert.equal(billedFigures.tax, 104.5);
  assert.equal(billedFigures.total, 2194.5);
  assert.equal(invoiceFigures.total, billedFigures.total);
});

test('CURRENT BEHAVIOUR: #1008 all 18% items without a coupon match the billed figures', function () {
  var items = [
    line(8, 'BEV-001', 'Assam CTC Masala Chai 250g', '0902', 18, 140, 1),
    line(12, 'BEV-003', 'Kokum Sherbet Concentrate 750ml', '2106', 18, 180, 2)
  ];
  var order = { id: 1008, coupon: '', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billedFigures = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      {
        name: 'Assam CTC Masala Chai 250g',
        sku: 'BEV-001',
        hsn: '0902',
        qty: 1,
        price: 140,
        gstPercent: 18,
        line: 140,
        lineTax: 25.2
      },
      {
        name: 'Kokum Sherbet Concentrate 750ml',
        sku: 'BEV-003',
        hsn: '2106',
        qty: 2,
        price: 180,
        gstPercent: 18,
        line: 360,
        lineTax: 64.8
      }
    ]
  });
  assert.equal(invoiceFigures.tax, billedFigures.tax);
  assert.equal(invoiceFigures.total, billedFigures.total);
});

test('invoice matches checkout HSN tax and capped coupon figures for persisted order lines', function () {
  var items = [
    {
      id: 5,
      sku: 'OIL-002',
      name: 'Cold-Pressed Groundnut Oil 5L',
      hsn: '1508',
      price: 1120,
      qty: 2
    }
  ];
  var order = { id: 1004, coupon: 'SAVE10', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billedFigures = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: billedFigures.subtotal,
    discount: billedFigures.discount,
    tax: billedFigures.tax,
    cgst: billedFigures.cgst,
    sgst: billedFigures.sgst,
    total: billedFigures.total,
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
});
