const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

test('CORRECT BEHAVIOUR: invoice figures match the billed pricing totals and GST breakdown', () => {
  const items = [{
    id: 1,
    name: 'Rice',
    sku: 'RICE-5KG',
    hsn: '1006',
    price: 100,
    qty: 2
  }];
  const billed = pricing.computeTotals(items, '');
  const printed = invoice.computeInvoiceFigures({
    id: 1,
    items,
    coupon: ''
  });

  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    cgst: printed.cgst,
    sgst: printed.sgst,
    total: printed.total,
    gstPercent: printed.rows[0].gstPercent
  }, {
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total,
    gstPercent: billed.lines[0].gstPercent
  });
});

test('invoice figures use the same HSN GST slab as billed pricing', () => {
  const items = [{
    id: 1,
    name: 'Rice',
    hsn: '1006',
    price: 100,
    qty: 2
  }];

  const billed = pricing.computeTotals(items, '');
  const printed = invoice.computeInvoiceFigures({
    id: 1,
    items,
    coupon: ''
  });

  assert.deepEqual({
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total
  }, {
    subtotal: 200,
    discount: 0,
    tax: 10,
    cgst: 5,
    sgst: 5,
    total: 210
  });

  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    cgst: printed.cgst,
    sgst: printed.sgst,
    total: printed.total,
    gstPercent: printed.rows[0].gstPercent
  }, {
    subtotal: 200,
    discount: 0,
    tax: 10,
    cgst: 5,
    sgst: 5,
    total: 210,
    gstPercent: 5
  });
});

test('invoice figures use the same capped coupon and post-discount GST as billed pricing', () => {
  const items = [{
    id: 2,
    name: 'Packaged tea',
    hsn: '0902',
    price: 100,
    qty: 20
  }];

  const billed = pricing.computeTotals(items, 'SAVE10');
  const printed = invoice.computeInvoiceFigures({
    id: 2,
    items,
    coupon: 'SAVE10'
  });

  assert.deepEqual({
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  }, {
    subtotal: 2000,
    discount: 150,
    tax: 333,
    total: 2183
  });

  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    total: printed.total
  }, {
    subtotal: 2000,
    discount: 150,
    tax: 333,
    total: 2183
  });
});

test('GST reconciliation matches billed and invoice figures from in-memory data', () => {
  const items = [{
    id: 1,
    name: 'Rice',
    hsn: '1006',
    price: 100,
    qty: 2
  }];
  const billed = pricing.computeTotals(items, '');
  const db = {
    orders: [{
      id: 7,
      date: '29/11/2026',
      customer: 'Walk-in',
      coupon: '',
      status: 'completed',
      items,
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      total: billed.total
    }]
  };

  const result = reports.getGstReconciliation(db);

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.deepEqual(result.rows[0], {
    orderId: 7,
    date: '29/11/2026',
    customer: 'Walk-in',
    coupon: '',
    ledgerSubtotal: 200,
    ledgerDiscount: 0,
    ledgerTax: 10,
    ledgerTotal: 210,
    invoiceDiscount: 0,
    invoiceTax: 10,
    invoiceTotal: 210,
    delta: 0,
    matched: true
  });
});
