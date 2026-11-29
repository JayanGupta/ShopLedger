const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('inventory.check accepts qty 1 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Widget is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('inventory.check accepts qty 1 with stock 4 and reserved 3', () => {
  const products = [{ id: 1, name: 'Widget', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('orders.cancel restores stock for a pending order exactly once', () => {
  const product = {
    id: 1,
    sku: 'SKU-1',
    name: 'Widget',
    hsn: '1234',
    price: 10,
    stock: 5,
    reserved: 2
  };
  // Match the line item shape built by routes/orders.js when it stores an order.
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  }];
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      items,
      total: 10
    }]
  };
  const snapshot = () => ({ stock: product.stock, reserved: product.reserved });

  const beforeOrder = snapshot();
  inventory.reserve(db.products, items);
  const afterReserve = snapshot();
  const result = orders.cancel(db, 1001, 'characterization');
  const afterCancel = snapshot();
  const repeatedResult = orders.cancel(db, 1001, 'characterization');
  const afterRepeatedCancel = snapshot();

  assert.equal(result.ok, true);
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel, repeatedResult, afterRepeatedCancel }, {
    beforeOrder: { stock: 5, reserved: 2 },
    afterReserve: { stock: 4, reserved: 2 },
    afterCancel: { stock: 5, reserved: 2 },
    repeatedResult: { ok: false, error: 'Order #1001 is already cancelled' },
    afterRepeatedCancel: { stock: 5, reserved: 2 }
  });
});

test('inventory permits exactly remaining sellable units and cancellation restores stock once', () => {
  const product = {
    id: 1,
    sku: 'SKU-1',
    name: 'Widget',
    hsn: '1234',
    price: 10,
    stock: 4,
    reserved: 3
  };
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  }];
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      items,
      total: 10
    }]
  };
  const snapshot = () => ({ stock: product.stock, reserved: product.reserved });

  const exactSale = inventory.check(db.products, items);
  const overSale = inventory.check(db.products, [{ id: product.id, qty: 2 }]);
  const beforeOrder = snapshot();
  inventory.reserve(db.products, items);
  const afterReserve = snapshot();
  const cancellation = orders.cancel(db, 1001, 'characterization');
  const afterCancel = snapshot();
  const repeatedCancellation = orders.cancel(db, 1001, 'characterization');
  const afterRepeatedCancellation = snapshot();

  assert.deepEqual({
    exactSale,
    overSale,
    beforeOrder,
    afterReserve,
    cancellationOk: cancellation.ok,
    afterCancel,
    repeatedCancellation,
    afterRepeatedCancellation
  }, {
    exactSale: { ok: true },
    overSale: {
      ok: false,
      msg: 'Widget is out of stock (1 sellable available)'
    },
    beforeOrder: { stock: 4, reserved: 3 },
    afterReserve: { stock: 3, reserved: 3 },
    cancellationOk: true,
    afterCancel: { stock: 4, reserved: 3 },
    repeatedCancellation: {
      ok: false,
      error: 'Order #1001 is already cancelled'
    },
    afterRepeatedCancellation: { stock: 4, reserved: 3 }
  });
});
