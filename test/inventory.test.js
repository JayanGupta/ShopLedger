const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(stock = 1, reserved = 0) {
  return { id: 7, sku: 'RICE-7', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function lineItem({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function stockCounts({ stock, reserved }) {
  return { stock, reserved };
}

function pendingOrder(product, qty) {
  const order = {
    id: 10,
    status: 'pending',
    paymentMode: 'cash',
    items: [lineItem(product, qty)]
  };
  return { products: [product], orders: [order] };
}

test('check accepts the last sellable unit', () => {
  const product = makeProduct();
  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [lineItem(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects two units when one is sellable', () => {
  const product = makeProduct();
  assert.deepEqual(inventory.check([product], [lineItem(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: check accepts zero when one unit is sellable', () => {
  const product = makeProduct();
  assert.deepEqual(inventory.check([product], [lineItem(product, 0)]), { ok: true });
});

test('check sells the remaining unit while protecting reserved stock', () => {
  const product = makeProduct(4, 3);
  assert.equal(inventory.getSellableStock(product), 1);
  assert.equal(inventory.check([product], [lineItem(product, 1)]).ok, true);
  assert.equal(inventory.check([product], [lineItem(product, 2)]).ok, false);
});

test('cancelling a pending order restores physical stock', () => {
  const product = makeProduct(4, 3);
  const db = pendingOrder(product, 1);

  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stockCounts(product), { stock: 3, reserved: 3 });

  const result = orders.cancel(db, 10, 'Customer cancelled');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
});

test('sellable stock can be exhausted and cancellation restores it once', async t => {
  await t.test('the final unit is sellable and duplicate lines cannot oversell', () => {
    const product = makeProduct(4, 3);
    const item = lineItem(product, 1);
    assert.deepEqual(inventory.check([product], [item]), { ok: true });
    assert.equal(inventory.check([product], [lineItem(product, 2)]).ok, false);
    assert.equal(inventory.check([product], [item, { ...item, id: String(item.id) }]).ok, false);

    const bulk = makeProduct(5, 3);
    const bulkItem = lineItem(bulk, 1);
    assert.deepEqual(inventory.check([bulk], [bulkItem, bulkItem]), { ok: true });
    assert.equal(inventory.check([bulk], [bulkItem, bulkItem, bulkItem]).ok, false);
  });

  await t.test('a second cancellation cannot return stock again', () => {
    const product = makeProduct(4, 3);
    const db = pendingOrder(product, 1);
    inventory.reserve(db.products, db.orders[0].items);
    assert.equal(inventory.getSellableStock(product), 0);

    assert.equal(orders.cancel(db, 10).ok, true);
    assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
    assert.equal(inventory.getSellableStock(product), 1);
    assert.equal(orders.cancel(db, 10).ok, false);
    assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
  });
});
