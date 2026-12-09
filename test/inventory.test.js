const { test } = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function stockLevels(product) {
  return [product.stock, product.reserved, inventory.getSellableStock(product)];
}

function pendingOrderFixture() {
  return {
    products: [
      { id: 6, sku: 'DRY-001', stock: 1, reserved: 0 },
      { id: 4, sku: 'OIL-001', stock: 22, reserved: 4 }
    ],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 4,
      total: 1407,
      items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }]
    }],
    customers: [{ id: 4, openingBalance: 1200, totalBilled: 1407, totalSettled: 1000 }]
  };
}

test('CURRENT BEHAVIOUR: DRY-001 accepts buying its last sellable unit', () => {
  const product = { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 };

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: 6, qty: 1 }]), { ok: true });
  assert.deepEqual(stockLevels(product), [1, 0, 1]);
});

test('CURRENT BEHAVIOUR: quantities exceeding sellable stock are rejected', () => {
  const product = { id: 4, name: 'Oil', stock: 4, reserved: 2 };

  assert.equal(inventory.getSellableStock(product), 2);
  assert.equal(inventory.check([product], [{ id: 4, qty: 1 }]).ok, true);
  assert.equal(inventory.check([product], [{ id: 4, qty: 3 }]).ok, false);
  assert.deepEqual(stockLevels(product), [4, 2, 2]);
});

test('CURRENT BEHAVIOUR: SPC-001 accepts quantity one with four physical and three reserved', () => {
  const product = { id: 11, sku: 'SPC-001', name: 'Byadgi Kashmiri Chilli Powder 500g', stock: 4, reserved: 3 };

  assert.equal(inventory.getSellableStock(product), 1);
  assert.equal(inventory.check([product], [{ id: 11, qty: 1 }]).ok, true);
  assert.deepEqual(stockLevels(product), [4, 3, 1]);
});

test('CURRENT BEHAVIOUR: stock operations reject zero and negative quantities', () => {
  for (const qty of [0, -1]) {
    const product = { id: 4, stock: 4, reserved: 1 };
    const items = [{ id: 4, qty }];

    assert.equal(inventory.check([product], items).ok, false);
    inventory.reserve([product], items);
    assert.deepEqual(stockLevels(product), [4, 1, 3]);
  }
});

test('CURRENT BEHAVIOUR: placing an order deducts physical stock and leaves reservations intact', () => {
  const product = { id: 4, stock: 6, reserved: 2 };
  const db = { products: [product], orders: [], nextOrderId: 1009 };
  const items = [{ id: 4, qty: 2 }];

  assert.deepEqual(stockLevels(product), [6, 2, 4]);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  const order = orders.add(db, { items, status: 'pending' });

  assert.deepEqual(stockLevels(product), [4, 2, 2]);
  assert.equal(order.status, 'pending');
  assert.deepEqual(order.items, [{ id: 4, qty: 2 }]);
  assert.deepEqual(db.orders, [order]);
});

test('CURRENT BEHAVIOUR: cancelling pending order 1007 changes status and restores physical stock', () => {
  const db = pendingOrderFixture();
  const before = db.products.map(stockLevels);
  assert.deepEqual(before, [[1, 0, 1], [22, 4, 18]]);

  const result = orders.cancel(db, 1007, 'Operator cancellation');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Operator cancellation');
  assert.match(result.order.cancelledAt, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.deepEqual(db.products.map(stockLevels), [[3, 0, 3], [24, 4, 20]]);
});

test('CURRENT BEHAVIOUR: release restores physical stock for id and productId lines', () => {
  const product = { id: 4, stock: 22, reserved: 4 };

  inventory.release([product], [{ id: 4, qty: 2 }]);
  assert.deepEqual(stockLevels(product), [24, 4, 20]);

  inventory.release([product], [{ productId: 4, qty: 2 }]);
  assert.deepEqual(stockLevels(product), [26, 4, 22]);
});

test('CURRENT BEHAVIOUR: repeating cancellation rejects it without further mutation', () => {
  const db = pendingOrderFixture();
  assert.equal(orders.cancel(db, 1007, 'First cancellation').ok, true);
  const afterFirst = structuredClone(db);

  assert.deepEqual(orders.cancel(db, 1007, 'Second cancellation'), {
    ok: false,
    error: 'Order #1007 is already cancelled'
  });
  assert.deepEqual(db, afterFirst);
});

test('EXPECTED BEHAVIOUR: checkout accepts a request for exactly the sellable quantity', () => {
  const product = { id: 6, sku: 'DRY-001', stock: 1, reserved: 0 };

  assert.equal(inventory.check([product], [{ id: 6, qty: 1 }]).ok, true);
});

test('EXPECTED BEHAVIOUR: quantities above sellable stock are rejected without changing stock', () => {
  const product = { id: 11, sku: 'SPC-001', stock: 4, reserved: 3 };

  assert.equal(inventory.check([product], [{ id: 11, qty: 2 }]).ok, false);
  assert.deepEqual(stockLevels(product), [4, 3, 1]);
});

test('EXPECTED BEHAVIOUR: purchasing the last sellable unit preserves reservations', () => {
  const product = { id: 11, sku: 'SPC-001', stock: 4, reserved: 3 };
  const items = [{ id: 11, qty: 1 }];

  assert.equal(inventory.check([product], items).ok, true);
  inventory.reserve([product], items);
  assert.deepEqual(stockLevels(product), [3, 3, 0]);
});

test('EXPECTED BEHAVIOUR: zero sellable stock cannot satisfy a positive purchase', () => {
  const product = { id: 11, stock: 3, reserved: 3 };

  assert.equal(inventory.check([product], [{ id: 11, qty: 1 }]).ok, false);
  assert.deepEqual(stockLevels(product), [3, 3, 0]);
});

test('EXPECTED BEHAVIOUR: cancelling a pending order restores every physical unit', () => {
  const db = pendingOrderFixture();

  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products.map(stockLevels), [[3, 0, 3], [24, 4, 20]]);
});

test('EXPECTED BEHAVIOUR: cancellation preserves reservations for productId lines', () => {
  const db = pendingOrderFixture();
  db.orders[0].items = [{ productId: 4, qty: 2 }];

  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.products[1].reserved, 4);
});

test('EXPECTED BEHAVIOUR: physical restoration accepts both order-line identifier formats', () => {
  const results = ['id', 'productId'].map(key => {
    const product = { id: 4, stock: 22, reserved: 4 };

    inventory.release([product], [{ [key]: 4, qty: 2 }]);
    return stockLevels(product);
  });

  assert.deepEqual(results, [[24, 4, 20], [24, 4, 20]]);
});

test('EXPECTED BEHAVIOUR: repeating cancellation never restores stock a second time', () => {
  const db = pendingOrderFixture();

  assert.equal(orders.cancel(db, 1007).ok, true);
  const afterFirst = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, afterFirst);
  assert.deepEqual(db.products.map(stockLevels), [[3, 0, 3], [24, 4, 20]]);
});

test('EXPECTED BEHAVIOUR: direct inventory operations reject invalid quantities without mutation', () => {
  const attempts = [0, -1, 1.5, NaN, Infinity, undefined, '', 'bad', true, [1], {}].map(qty => {
    const before = { id: 4, stock: 22, reserved: 4 };
    const reserved = { ...before };
    const restored = { ...before };
    const accepted = inventory.check([before], [{ id: 4, qty }]).ok;

    inventory.reserve([reserved], [{ id: 4, qty }]);
    inventory.release([restored], [{ productId: 4, qty }]);
    return { accepted, reserved: stockLevels(reserved), restored: stockLevels(restored) };
  });

  assert.deepEqual(attempts, Array.from({ length: attempts.length }, () => ({
    accepted: false,
    reserved: [22, 4, 18],
    restored: [22, 4, 18]
  })));
});

test('EXPECTED BEHAVIOUR: placing then cancelling a pending order restores its original stock levels', () => {
  const product = { id: 4, stock: 6, reserved: 2 };
  const db = { products: [product], orders: [], nextOrderId: 1009 };
  const items = [{ id: 4, qty: 2 }];
  const before = stockLevels(product);

  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  const order = orders.add(db, { items, status: 'pending' });
  assert.deepEqual(stockLevels(product), [4, 2, 2]);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(stockLevels(product), before);
});

test('EXPECTED BEHAVIOUR: cancellation route reverses Khata and writes one audit record', t => {
  const store = require('../lib/store');
  const router = require('../routes/orders');
  const db = pendingOrderFixture();
  db.auditLog = [];
  t.mock.method(store, 'read', () => db);
  const write = t.mock.method(store, 'write', saved => assert.equal(saved, db));
  const route = router.stack.find(layer => layer.route?.path === '/orders/:id/cancel').route;

  function cancel() {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
    route.dispatch({ method: 'POST', params: { id: '1007' }, body: {} }, res, assert.fail);
    return res;
  }

  const result = cancel();
  assert.equal(result.statusCode, 200);
  assert.equal(result.body.status, 'cancelled');
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(db.customers[0].balance, 200);
  assert.equal(db.auditLog.length, 1);
  assert.equal(db.auditLog[0].action, 'ORDER_CANCELLED');
  assert.equal(db.auditLog[0].details, 'Order #1007 cancelled');

  assert.equal(cancel().statusCode, 400);
  assert.equal(db.auditLog.length, 1);
  assert.equal(write.mock.callCount(), 1);
  assert.equal(db.customers[0].balance, 200);
});

test('EXPECTED BEHAVIOUR: duplicate lines share the same sellable stock', () => {
  const product = { id: 11, stock: 5, reserved: 3 };
  const over = [{ id: 11, qty: 1 }, { id: '11', qty: 2 }];

  assert.equal(inventory.check([product], over).ok, false);
  assert.equal(inventory.reserve([product], over).ok, false);
  assert.deepEqual(stockLevels(product), [5, 3, 2]);

  const exact = [{ id: 11, qty: 1 }, { id: '11', qty: 1 }];
  assert.equal(inventory.check([product], exact).ok, true);
  assert.equal(inventory.reserve([product], exact).ok, true);
  assert.deepEqual(stockLevels(product), [3, 3, 0]);
});

test('EXPECTED BEHAVIOUR: a bad later line prevents any stock or cancellation changes', () => {
  const db = pendingOrderFixture();
  const lines = [{ id: 4, qty: 1 }, { id: 6, qty: 0 }];
  db.orders[0].items = lines;
  const before = structuredClone(db);

  assert.equal(inventory.reserve(db.products, lines).ok, false);
  assert.deepEqual(db, before);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, before);
});
