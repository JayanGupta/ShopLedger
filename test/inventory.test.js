const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const { cancel } = require('../lib/orders');

const outOfStock = {
  ok: false,
  msg: 'Rice is out of stock (1 sellable available)'
};

for (const { qty, description, expected } of [
  { qty: 1, description: 'accepts qty 1 with one sellable unit', expected: { ok: true } },
  { qty: 2, description: 'rejects qty 2 with one sellable unit', expected: outOfStock },
  { qty: 0, description: 'accepts qty 0 with one sellable unit', expected: { ok: true } }
]) {
  test('CURRENT BEHAVIOUR: check ' + description, () => {
    const product = { id: 1, name: 'Rice', stock: 1, reserved: 0 };

    assert.deepEqual(inventory.check([product], [{ id: product.id, qty }]), expected);
  });
}

test('CURRENT BEHAVIOUR: check accepts qty 1 with stock 4 and reserved 3', () => {
  const product = { id: 1, name: 'Rice', stock: 4, reserved: 3 };

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: product.id, qty: 1 }]), { ok: true });
});

function stockCounts({ stock, reserved }) {
  return { stock, reserved };
}

test('CURRENT BEHAVIOUR: cancelling a pending order restores deducted stock', () => {
  const product = {
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 50,
    stock: 8,
    reserved: 3
  };
  const order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [{
      id: product.id,
      sku: product.sku,
      name: product.name,
      hsn: product.hsn,
      price: product.price,
      qty: 2
    }]
  };
  const db = { products: [product], orders: [order] };

  const beforeReserve = stockCounts(product);
  inventory.reserve(db.products, order.items);
  const afterReserve = stockCounts(product);
  const result = cancel(db, order.id);
  const afterCancel = stockCounts(product);

  assert.equal(result.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual({ beforeReserve, afterReserve, afterCancel }, {
    beforeReserve: { stock: 8, reserved: 3 },
    afterReserve: { stock: 6, reserved: 3 },
    afterCancel: { stock: 8, reserved: 3 }
  });
});

test('sells exactly the remaining sellable quantity and restores it once on cancellation', () => {
  const product = {
    id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 50, stock: 6, reserved: 3
  };
  const line = {
    id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2
  };
  const order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [line, { ...line, qty: 1 }]
  };
  const db = { products: [product], orders: [order] };

  const exact = inventory.check(db.products, [{ ...line, qty: 3 }]);
  const exactSplit = inventory.check(db.products, order.items);
  const excessSplit = inventory.check(db.products, [line, { ...line }]);
  inventory.reserve(db.products, order.items);
  const afterReserve = stockCounts(product);
  const firstCancel = cancel(db, order.id);
  const afterCancel = stockCounts(product);
  const secondCancel = cancel(db, order.id);

  assert.deepEqual({
    exact: exact.ok,
    exactSplit: exactSplit.ok,
    excessSplit: excessSplit.ok,
    afterReserve,
    firstCancel: firstCancel.ok,
    afterCancel,
    secondCancel: secondCancel.ok,
    afterSecondCancel: stockCounts(product)
  }, {
    exact: true,
    exactSplit: true,
    excessSplit: false,
    afterReserve: { stock: 3, reserved: 3 },
    firstCancel: true,
    afterCancel: { stock: 6, reserved: 3 },
    secondCancel: false,
    afterSecondCancel: { stock: 6, reserved: 3 }
  });
});
