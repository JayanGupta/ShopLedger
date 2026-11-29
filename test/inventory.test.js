const assert = require('node:assert/strict');
const test = require('node:test');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function productWithStock(stock, reserved) {
  return { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

test('CURRENT BEHAVIOUR: stock check accepts the last sellable unit', () => {
  const product = productWithStock(1, 0);

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: product.id, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock check rejects two units when only one is sellable', () => {
  const product = productWithStock(1, 0);

  assert.deepEqual(inventory.check([product], [{ id: product.id, qty: 2 }]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)',
  });
});

test('CURRENT BEHAVIOUR: stock check accepts zero when one unit is sellable', () => {
  const product = productWithStock(1, 0);

  assert.deepEqual(inventory.check([product], [{ id: product.id, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: three reserved units leave one unit available for sale', () => {
  const product = productWithStock(4, 3);

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: product.id, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock and preserves reservations', () => {
  const product = productWithStock(4, 1);
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 2,
  }];
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [product], orders: [order] };

  const beforeOrder = { stock: product.stock, reserved: product.reserved };
  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const cancellation = orders.cancel(db, order.id, 'Cancelled by customer');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.equal(cancellation.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 4, reserved: 1 },
    afterReserve: { stock: 2, reserved: 1 },
    afterCancel: { stock: 4, reserved: 1 },
  });
});

test('selling exactly the available stock allows one cancellation to restore it', () => {
  const lastUnit = productWithStock(4, 3);
  const product = productWithStock(4, 1);
  const line = { id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2 };
  const order = { id: 1002, status: 'pending', paymentMode: 'cash', items: [line, { ...line, qty: 1 }] };
  const db = { products: [product], orders: [order] };

  const lastUnitAllowed = inventory.check([lastUnit], [{ id: lastUnit.id, qty: 1 }]).ok;
  const exactTotalAllowed = inventory.check(db.products, order.items).ok;
  const excessTotalAllowed = inventory.check(db.products, [line, { ...line, id: String(line.id) }]).ok;
  inventory.reserve(db.products, order.items);
  const sellableAfterOrder = inventory.getSellableStock(product);
  const cancelled = orders.cancel(db, order.id);
  const stockAfterCancel = product.stock;
  const retried = orders.cancel(db, order.id);

  assert.deepEqual({
    lastUnitAllowed,
    exactTotalAllowed,
    excessTotalAllowed,
    sellableAfterOrder,
    cancelled: cancelled.ok,
    stockAfterCancel,
    retried: retried.ok,
    stockAfterRetry: product.stock,
    reserved: product.reserved,
  }, {
    lastUnitAllowed: true,
    exactTotalAllowed: true,
    excessTotalAllowed: false,
    sellableAfterOrder: 0,
    cancelled: true,
    stockAfterCancel: 4,
    retried: false,
    stockAfterRetry: 4,
    reserved: 1,
  });
});
