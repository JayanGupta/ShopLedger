var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

// Characterization tests retain behavior outside the ticket; regression tests
// specify exact-stock sales and restoration on cancellation.
// All fixtures are in memory. Do not import store or use the application database.
function makeProduct(stock, reserved) {
  return {
    id: 1,
    sku: 'TEST-001',
    name: 'Test Rice',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

// Match the stored line fields constructed in routes/orders.js, including id
// rather than productId. Zero quantity is a direct helper test: the route
// normalizes a submitted zero to one before building its line.
function makeLine(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

[
  { stock: 1, reserved: 0 },
  { stock: 4, reserved: 3 }
].forEach(function (fixture) {
  [1, 2, 0].forEach(function (qty) {
    var outcome = qty <= 1 ? 'accepts' : 'rejects';
    var prefix = qty === 1 ? 'REGRESSION: ' : 'CURRENT BEHAVIOUR: ';
    test(prefix + 'check ' + outcome + ' qty ' + qty +
      ' with stock ' + fixture.stock + ' and reserved ' + fixture.reserved,
    function () {
      var product = makeProduct(fixture.stock, fixture.reserved);
      var items = [makeLine(product, qty)];

      assert.equal(inventory.getSellableStock(product), 1);
      var result = inventory.check([product], items);

      if (qty <= 1) {
        assert.deepEqual(result, { ok: true });
      } else {
        assert.deepEqual(result, {
          ok: false,
          msg: 'Test Rice is out of stock (1 sellable available)'
        });
      }
    });
  });
});

test('REGRESSION: pending cancellation restores deducted stock and preserves reserved units', function (t) {
  var product = makeProduct(6, 3);
  var items = [makeLine(product, 2)];
  var db = { products: [product], orders: [] };
  var snapshots = [];

  function record(stage) {
    var snapshot = { stage: stage, stock: product.stock, reserved: product.reserved };
    snapshots.push(snapshot);
    t.diagnostic(JSON.stringify(snapshot));
  }

  record('Before order');
  // This quantity passes today's check, so the cancellation fixture represents
  // an order that the route could actually accept.
  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  record('After reserve');

  var order = {
    id: 1001,
    date: '01/01/2026',
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: items,
    coupon: '',
    subtotal: 200,
    discount: 0,
    tax: 10,
    total: 210
  };
  db.orders.push(order);

  var result = orders.cancel(db, order.id, 'Characterization test');
  record('After cancel');

  assert.equal(result.ok, true);
  assert.strictEqual(result.order, order);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'Characterization test');
  assert.deepEqual(snapshots, [
    { stage: 'Before order', stock: 6, reserved: 3 },
    { stage: 'After reserve', stock: 4, reserved: 3 },
    { stage: 'After cancel', stock: 6, reserved: 3 }
  ]);
});

[
  { stock: 1, reserved: 0, qty: 1 },
  { stock: 4, reserved: 3, qty: 1 },
  { stock: 6, reserved: 3, qty: 3 }
].forEach(function (fixture) {
  test('REGRESSION: check accepts exact sellable qty ' + fixture.qty +
    ' with stock ' + fixture.stock + ' and reserved ' + fixture.reserved,
  function () {
    var product = makeProduct(fixture.stock, fixture.reserved);
    assert.deepEqual(inventory.check([product], [makeLine(product, fixture.qty)]), { ok: true });
  });
});

test('REGRESSION: check rejects repeated product lines exceeding sellable stock', function () {
  var product = makeProduct(4, 1);
  var items = [makeLine(product, 2), makeLine(product, 2)];
  // The API accepts repeated IDs, so the combined quantity must be checked.
  assert.deepEqual(inventory.check([product], items), {
    ok: false,
    msg: 'Test Rice is out of stock (3 sellable available)'
  });
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 1);
});

test('REGRESSION: check accepts repeated product lines totalling exact sellable stock', function () {
  var product = makeProduct(4, 1);
  var items = [makeLine(product, 1), makeLine(product, 2)];
  assert.deepEqual(inventory.check([product], items), { ok: true });
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 1);
});

['pending', 'completed'].forEach(function (status) {
  test('REGRESSION: cancelling a ' + status + ' order restores every item exactly once', function (t) {
    var firstProduct = makeProduct(6, 3);
    var secondProduct = makeProduct(8, 2);
    secondProduct.id = 2;
    secondProduct.sku = 'TEST-002';
    var products = [firstProduct, secondProduct];
    var items = [makeLine(firstProduct, 2), makeLine(secondProduct, 3)];
    var order = {
      id: 1001,
      status: status,
      paymentMode: 'cash',
      customerId: null,
      items: items
    };
    var db = { products: products, orders: [order] };

    function snapshot() {
      return products.map(function (product) {
        return { id: product.id, stock: product.stock, reserved: product.reserved };
      });
    }

    var before = snapshot();
    assert.deepEqual(inventory.check(products, items), { ok: true });
    inventory.reserve(products, items);
    assert.deepEqual(snapshot(), [
      { id: 1, stock: 4, reserved: 3 },
      { id: 2, stock: 5, reserved: 2 }
    ]);

    var firstCancel = orders.cancel(db, order.id, 'First cancellation');
    var afterFirstCancel = snapshot();
    var secondCancel = orders.cancel(db, order.id, 'Repeated cancellation');
    var afterSecondCancel = snapshot();
    t.diagnostic(JSON.stringify({ before: before, afterFirstCancel: afterFirstCancel, afterSecondCancel: afterSecondCancel }));

    assert.equal(firstCancel.ok, true);
    assert.equal(order.status, 'cancelled');
    assert.deepEqual(secondCancel, { ok: false, error: 'Order #1001 is already cancelled' });
    assert.equal(order.cancelReason, 'First cancellation');
    assert.deepEqual(afterFirstCancel, before, 'First cancellation must restore physical stock without changing reservations');
    assert.deepEqual(afterSecondCancel, before, 'Repeated cancellation must not restore stock a second time');
  });
});
