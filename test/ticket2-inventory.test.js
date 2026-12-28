// Ticket #2 — last sellable unit must be sellable, cancelling must restore stock.
// Run: npm test  (node --test)

var test = require('node:test');
var assert = require('node:assert');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('the last sellable unit can be sold', function () {
  var products = [
    { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, name: 'Byadgi Kashmiri Chilli Powder 500g', stock: 4, reserved: 3 }
  ];
  assert.strictEqual(inventory.getSellableStock(products[0]), 1);
  assert.deepStrictEqual(inventory.check(products, [{ id: 6, qty: 1 }]), { ok: true });
  assert.deepStrictEqual(inventory.check(products, [{ id: 11, qty: 1 }]), { ok: true });
});

test('selling beyond stock is still rejected', function () {
  var products = [{ id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 }];
  var res = inventory.check(products, [{ id: 6, qty: 2 }]);
  assert.strictEqual(res.ok, false);
  assert.match(res.msg, /out of stock/);
});

test('cancelling an order puts the physical stock back', function () {
  var db = {
    products: [
      { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 18, reserved: 2 },
      { id: 4, name: 'Sunflower Oil 5L', stock: 22, reserved: 4 }
    ],
    orders: [],
    customers: [],
    settlements: [],
    nextOrderId: 1007
  };
  var items = [
    { id: 6, sku: 'DRY-006', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 950, qty: 2 },
    { id: 4, sku: 'DRY-004', name: 'Sunflower Oil 5L', hsn: '1512', price: 700, qty: 2 }
  ];
  inventory.reserve(db.products, items);
  assert.strictEqual(db.products[0].stock, 16);
  assert.strictEqual(db.products[1].stock, 20);

  var order = orders.add(db, { customer: 'Suresh Deshmukh', paymentMode: 'cash', items: items, total: 3300 });
  assert.strictEqual(orders.cancel(db, order.id, 'Test cancel').ok, true);
  assert.strictEqual(db.products[0].stock, 18);
  assert.strictEqual(db.products[1].stock, 22);
  assert.strictEqual(db.products[0].reserved, 2, 'wholesale reservations untouched');
  assert.strictEqual(db.products[1].reserved, 4);
});