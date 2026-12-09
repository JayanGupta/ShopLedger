const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const ghee = { id: 6, sku: 'DRY-001', name: 'A2 Ghee', hsn: '0405', price: 450,
  stock: 1, reserved: 0 };
const chilli = { id: 11, sku: 'SPC-001', name: 'Chilli Powder', hsn: '0904', price: 230,
  stock: 4, reserved: 3 };

function lineItem({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('the last physically available unit can be sold', () => {
  assert.equal(inventory.check([ghee], [lineItem(ghee, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two units are rejected when one is sellable', () => {
  assert.equal(inventory.check([ghee], [lineItem(ghee, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: a zero-quantity check passes when one unit is sellable', () => {
  assert.equal(inventory.check([ghee], [lineItem(ghee, 0)]).ok, true);
});

test('the last sellable unit can be sold when other units are held for wholesale', () => {
  assert.equal(inventory.getSellableStock(chilli), 1);
  assert.equal(inventory.check([chilli], [lineItem(chilli, 1)]).ok, true);
});

test('cancellation restores physical stock once and preserves wholesale holds', () => {
  const product = { ...chilli, stock: 5 };
  const order = { id: 1007, status: 'pending', items: [lineItem(product, 1)] };
  const db = { products: [product], orders: [order] };

  assert.deepEqual([product.stock, product.reserved], [5, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([product.stock, product.reserved], [5, 3]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual([product.stock, product.reserved], [5, 3]);
});

test('stock checks enforce the sellable limit across duplicate product lines', () => {
  const product = { ...chilli, stock: 5 };
  const first = lineItem(product, 1);
  const second = { ...first, id: String(product.id) };
  assert.deepEqual([
    inventory.check([product], [lineItem(product, 2)]).ok,
    inventory.check([product], [first, second]).ok,
    inventory.check([product], [first, second, first]).ok
  ], [true, true, false]);
});
