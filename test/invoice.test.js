var assert = require('assert');
var fs = require('fs');
var path = require('path');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

var db = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
var orderIds = [1001, 1002, 1004, 1007, 1008];

orderIds.forEach(function (id) {
  var order = db.orders.filter(function (candidate) { return candidate.id === id; })[0];
  assert(order, 'fixture order #' + id + ' exists');

  var checkout = pricing.computeTotals(order.items, order.coupon);
  var generatedInvoice = invoice.computeInvoiceFigures(order);

  assert.strictEqual(generatedInvoice.subtotal, checkout.subtotal, 'order #' + id + ' subtotal');
  assert.strictEqual(generatedInvoice.discount, checkout.discount, 'order #' + id + ' discount');
  assert.strictEqual(generatedInvoice.tax, checkout.tax, 'order #' + id + ' GST');
  assert.strictEqual(generatedInvoice.cgst, checkout.cgst, 'order #' + id + ' CGST');
  assert.strictEqual(generatedInvoice.sgst, checkout.sgst, 'order #' + id + ' SGST');
  assert.strictEqual(generatedInvoice.total, checkout.total, 'order #' + id + ' total');
  assert.strictEqual(generatedInvoice.total, order.total, 'order #' + id + ' stored ledger total');
  assert.strictEqual(generatedInvoice.tax, order.tax, 'order #' + id + ' stored ledger GST');
});

console.log('Invoice regression tests passed for orders ' + orderIds.join(', ') + '.');
