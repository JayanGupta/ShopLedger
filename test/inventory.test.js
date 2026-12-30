const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, name: 'Test item', stock, reserved };
}

function lineItem(qty) {
  // Matches the order line fields built in routes/orders.js.
  return { id: 7, sku: 'TEST-007', name: 'Test item', hsn: '1006', price: 10, qty };
}

function pendingOrderDb() {
  return {
    products: [product(5, 3)],
    orders: [{
      id: 1007,
      date: '04/03/2022',
      paymentMode: 'cash',
      status: 'pending',
      items: [lineItem(1)],
      total: 10
    }]
  };
}

test('CURRENT BEHAVIOUR: qty 1 is accepted when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [lineItem(1)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: qty 2 is rejected when sellable stock is 1', () => {
  assert.equal(inventory.check([product(1, 0)], [lineItem(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: qty 0 passes when sellable stock is 1', () => {
  assert.deepStrictEqual(inventory.check([product(1, 0)], [lineItem(0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock 4 reserved 3 allows qty 1', () => {
  const result = inventory.check([product(4, 3)], [lineItem(1)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancel restores stock for id-based line items', () => {
  const db = pendingOrderDb();
  const tracked = () => ({ stock: db.products[0].stock, reserved: db.products[0].reserved });

  assert.deepStrictEqual(tracked(), { stock: 5, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepStrictEqual(tracked(), { stock: 4, reserved: 3 });

  const cancelled = orders.cancel(db, 1007, 'test');
  assert.equal(cancelled.ok, true);
  assert.deepStrictEqual(tracked(), { stock: 5, reserved: 3 });
});

test('CURRENT BEHAVIOUR: repeated cancellation is rejected and leaves stock unchanged', () => {
  const db = pendingOrderDb();
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 1007).ok, true);
  const afterFirst = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepStrictEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, afterFirst);
});

test('An order can buy exactly the remaining sellable quantity', () => {
  const products = [product(1, 0)];
  assert.deepStrictEqual(inventory.check(products, [lineItem(1)]), { ok: true });
  assert.equal(inventory.check(products, [lineItem(2)]).ok, false);

  const reserved = [product(4, 3)];
  assert.deepStrictEqual(inventory.check(reserved, [lineItem(1)]), { ok: true });
  assert.equal(inventory.check(reserved, [lineItem(2)]).ok, false);
  assert.equal(inventory.check([product(1, 0)], [lineItem(1), lineItem(1)]).ok, false);
});

test('Cancelling a reserved pending order restores stock exactly once', () => {
  const db = pendingOrderDb();
  const tracked = () => ({ stock: db.products[0].stock, reserved: db.products[0].reserved });

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepStrictEqual(tracked(), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1007, 'test').ok, true);
  assert.deepStrictEqual(tracked(), { stock: 5, reserved: 3 });

  assert.equal(orders.cancel(db, 1007, 'again').ok, false);
  assert.deepStrictEqual(tracked(), { stock: 5, reserved: 3 });
});
