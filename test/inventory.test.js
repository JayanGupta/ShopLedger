var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('last sellable units can be bought and cancellation restores stock once', function () {
  var products = [{ id: 1, name: 'Test item', stock: 6, reserved: 1 }];
  var product = products[0];
  var exactQuantity = inventory.check(products, [{ id: 1, qty: 5 }]);
  var overQuantity = inventory.check(products, [{ id: 1, qty: 6 }]);
  var duplicateLinesOverQuantity = inventory.check(products, [
    { id: 1, qty: 3 },
    { id: 1, qty: 3 }
  ]);
  product.stock -= 2;

  var db = {
    products: products,
    orders: [{
      id: 10,
      status: 'completed',
      paymentMode: 'cash',
      items: [{ id: 1, qty: 2 }]
    }]
  };

  var cancelled = orders.cancel(db, 10, 'test');
  var stockAfterCancel = product.stock;
  var cancelledAgain = orders.cancel(db, 10, 'test');

  assert.deepEqual({
    exactQuantityAllowed: exactQuantity.ok,
    overQuantityAllowed: overQuantity.ok,
    duplicateLinesOverQuantityAllowed: duplicateLinesOverQuantity.ok,
    stockAfterCancel: stockAfterCancel,
    secondCancelAllowed: cancelledAgain.ok,
    stockAfterSecondCancel: product.stock,
    firstCancelAllowed: cancelled.ok
  }, {
    exactQuantityAllowed: true,
    overQuantityAllowed: false,
    duplicateLinesOverQuantityAllowed: false,
    stockAfterCancel: 6,
    secondCancelAllowed: false,
    stockAfterSecondCancel: 6,
    firstCancelAllowed: true
  });
});
