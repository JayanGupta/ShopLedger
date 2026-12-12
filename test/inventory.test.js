const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'FIXTURE', name: 'Fixture product', hsn: '0904', price: 100, stock, reserved };
}

function line(product, qty) {
  const { id, sku, name, hsn, price } = product;
  return { id, sku, name, hsn, price, qty };
}

function quantities({ stock, reserved }) {
  return { stock, reserved };
}

test('checking the last physical unit accepts qty 1 or 0 and rejects qty 2', () => {
  const p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.deepEqual(inventory.check([p], [line(p, 2)]), {
    ok: false, msg: 'Fixture product is out of stock (1 sellable available)'
  });
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('checking the last sellable unit with wholesale holds accepts qty 1', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('cancelling a pending order restores physical stock', () => {
  const p = product(5, 3);
  const order = { id: 1007, status: 'pending', items: [line(p, 1)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual(quantities(p), { stock: 5, reserved: 3 });

  inventory.reserve(db.products, order.items);
  assert.deepEqual(quantities(p), { stock: 4, reserved: 3 });

  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(quantities(p), { stock: 5, reserved: 3 });
});

test('orders can use all sellable stock and cancellation restores it once', async t => {
  await t.test('duplicate lines share a single sellable quantity', () => {
    const p = product(6, 3);
    assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
    assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
    assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
    assert.equal(inventory.check([p], [line(p, 4)]).ok, false);
  });

  await t.test('repeated cancellation preserves physical stock and the Khata reversal', () => {
    const p = product(6, 3);
    const order = {
      id: 1007, status: 'pending', items: [line(p, 1), line(p, 2)],
      paymentMode: 'khata', customerId: 1, total: 300
    };
    const customer = { id: 1, totalBilled: 500, balance: 500 };
    const db = { products: [p], orders: [order], customers: [customer] };
    inventory.reserve(db.products, order.items);
    assert.deepEqual(quantities(p), { stock: 3, reserved: 3 });

    assert.equal(orders.cancel(db, 1007).ok, true);
    assert.deepEqual(quantities(p), { stock: 6, reserved: 3 });
    assert.equal(customer.balance, 200);

    assert.equal(orders.cancel(db, 1007).ok, false);
    assert.deepEqual(quantities(p), { stock: 6, reserved: 3 });
    assert.equal(customer.balance, 200);
  });
});
