const { test } = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1,
    name: 'Widget',
    sku: 'W-1',
    hsn: '1234',
    price: 10,
    stock: stock,
    reserved: reserved || 0
  };
}

test('FIXED BEHAVIOUR: inventory.check accepts qty 1 when sellable stock is 1', () => {
  const result = inventory.check([product(1)], [{ id: 1, qty: 1 }]);

  assert.deepStrictEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1)], [{ id: 1, qty: 2 }]);

  assert.deepStrictEqual(result, {
    ok: false,
    msg: 'Widget is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product(1)], [{ id: 1, qty: 0 }]);

  assert.deepStrictEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check accepts the one sellable unit when stock 4 has 3 reserved', () => {
  const result = inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]);

  assert.deepStrictEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a sale preserves separately reserved inventory', () => {
  const db = {
    products: [product(5, 3)],
    orders: [],
    nextOrderId: 1001
  };
  const items = [{
    id: 1,
    sku: 'W-1',
    name: 'Widget',
    hsn: '1234',
    price: 10,
    qty: 1
  }];

  inventory.reserve(db.products, items);
  assert.deepStrictEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 4, reserved: 3 }
  );

  const order = orders.add(db, {
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: items,
    coupon: '',
    subtotal: 10,
    discount: 0,
    tax: 0,
    total: 10
  });

  assert.equal(orders.cancel(db, order.id, 'Test cancellation').ok, true);
  assert.deepStrictEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 3 }
  );
  assert.equal(orders.cancel(db, order.id, 'Duplicate cancellation').ok, false);
  assert.deepStrictEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 3 }
  );
});

test('FIXED BEHAVIOUR: cancelling a pending order restores route-stored items', () => {
  const db = {
    products: [product(5)],
    orders: [],
    nextOrderId: 1001
  };
  const items = [{
    id: 1,
    sku: 'W-1',
    name: 'Widget',
    hsn: '1234',
    price: 10,
    qty: 1
  }];

  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const order = orders.add(db, {
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: items,
    coupon: '',
    subtotal: 10,
    discount: 0,
    tax: 0,
    total: 10
  });

  orders.cancel(db, order.id, 'Test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepStrictEqual({ before, afterReserve, afterCancel }, {
    before: { stock: 5, reserved: 0 },
    afterReserve: { stock: 4, reserved: 0 },
    afterCancel: { stock: 5, reserved: 0 }
  });
});

test('FIXED BEHAVIOUR: selling the last unit succeeds and cancellation restores it exactly once', () => {
  const db = {
    products: [product(1)],
    orders: [],
    nextOrderId: 1001
  };
  const items = [{
    id: 1,
    sku: 'W-1',
    name: 'Widget',
    hsn: '1234',
    price: 10,
    qty: 1
  }];

  assert.deepStrictEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  assert.deepStrictEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 0, reserved: 0 }
  );

  const order = orders.add(db, {
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: items,
    coupon: '',
    subtotal: 10,
    discount: 0,
    tax: 0,
    total: 10
  });

  assert.equal(orders.cancel(db, order.id, 'Test cancellation').ok, true);
  assert.deepStrictEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 1, reserved: 0 }
  );
  assert.equal(orders.cancel(db, order.id, 'Duplicate cancellation').ok, false);
  assert.deepStrictEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 1, reserved: 0 }
  );
});
