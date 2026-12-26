const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

for (const [sku, stock, reserved] of [['DRY-001', 1, 0], ['SPC-001', 4, 3]]) {
  test(sku + ' can sell its last available unit exactly once', () => {
    const product = { id: 1, sku, stock, reserved };
    const items = [{ id: 1, qty: 1 }];
    assert.equal(inventory.check([product], items).ok, true);
    inventory.reserve([product], items);
    assert.equal(product.stock, reserved);
    assert.equal(product.reserved, reserved);
    assert.equal(inventory.check([product], items).ok, false);
  });
}

test('combined order lines can exhaust sellable stock but cannot use reserved units', () => {
  const products = [{ id: 1, stock: 5, reserved: 2 }];
  const items = [{ id: 1, qty: 2 }, { id: 1, qty: 1 }];
  assert.equal(inventory.check(products, items).ok, true);
  items[1].qty = 2;
  assert.equal(inventory.check(products, items).ok, false);
});

test('cancelling #1007 restores both products once and preserves wholesale reservations', () => {
  const db = {
    products: [{ id: 6, stock: 1, reserved: 0 }, { id: 4, stock: 22, reserved: 4 }],
    orders: [{ id: 1007, status: 'pending', items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }] }]
  };
  const expected = [{ id: 6, stock: 3, reserved: 0 }, { id: 4, stock: 24, reserved: 4 }];
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products, expected);
  assert.deepEqual(db.products.map(inventory.getSellableStock), [3, 20]);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db.products, expected);
});

test('CURRENT BEHAVIOUR: a zero quantity passes the stock check without deducting stock', () => {
  const products = [{ id: 11, stock: 4, reserved: 3 }];
  const items = [{ id: 11, qty: 0 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 4);
});

test('two units cannot be sold when only one is available', () => {
  const products = [{ id: 11, stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 11, qty: 2 }]).ok, false);
});

test('reserve and cancel restore the original physical and sellable quantities once', () => {
  const product = { id: 11, stock: 4, reserved: 3 };
  const items = [{ id: 11, sku: 'SPC-001', name: 'Chilli powder', hsn: '0904', price: 200, qty: 1 }];
  const db = { products: [product], orders: [{ id: 42, status: 'pending', items }] };
  function quantities() {
    return [product.stock, product.reserved, inventory.getSellableStock(product)];
  }

  assert.deepEqual(quantities(), [4, 3, 1]);
  inventory.reserve(db.products, items);
  assert.deepEqual(quantities(), [3, 3, 0]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.deepEqual(quantities(), [4, 3, 1]);
  assert.equal(orders.cancel(db, 42).ok, false);
  assert.deepEqual(quantities(), [4, 3, 1]);
});
