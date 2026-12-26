var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');

function products() {
  return [
    { id: 6, name: 'DRY-001', stock: 1, reserved: 0 },
    { id: 11, name: 'SPC-001', stock: 4, reserved: 3 }
  ];
}

test('CURRENT BEHAVIOUR wholesale holds reduce sellable stock', function () {
  assert.equal(inventory.getSellableStock(products()[1]), 1);
});

test('CURRENT BEHAVIOUR checkout accepts the last unit', function () {
  assert.equal(inventory.check(products(), [{ id: 6, qty: 1 }]).ok, true);
});

products().forEach(function (product) {
  test(product.name + ' sells its last unit without consuming reservations', function () {
    var catalog = products();
    var items = [{ id: product.id, qty: 1 }];
    assert.equal(inventory.check(catalog, items).ok, true);
    inventory.reserve(catalog, items);
    var remaining = inventory.find(catalog, product.id);
    assert.equal(remaining.stock, product.reserved);
    assert.equal(remaining.reserved, product.reserved);
    assert.equal(inventory.check(catalog, items).ok, false);
  });

  test(product.name + ' rejects quantity two when only one is sellable', function () {
    assert.equal(inventory.check(products(), [{ id: product.id, qty: 2 }]).ok, false);
  });
});

test('split lines may reach but cannot exceed sellable stock', function () {
  var catalog = [{ id: 4, stock: 7, reserved: 3 }];
  var items = [{ id: 4, qty: 2 }, { id: 4, qty: 2 }];
  assert.equal(inventory.check(catalog, items).ok, true);
  items[1].qty = 3;
  assert.equal(inventory.check(catalog, items).ok, false);
});
