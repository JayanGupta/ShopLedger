const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function lineItem(item, qty) {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    hsn: item.hsn,
    price: item.price,
    qty
  };
}

function stockState(item) {
  return { stock: item.stock, reserved: item.reserved };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit', () => {
  const item = product(1);
  assert.equal(inventory.check([item], [lineItem(item, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: check rejects two units and allows zero when one is sellable', () => {
  const item = product(1);
  assert.equal(inventory.check([item], [lineItem(item, 2)]).ok, false);
  assert.equal(inventory.check([item], [lineItem(item, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: check accepts the one unit outside wholesale reservations', () => {
  const item = product(4, 3);
  assert.equal(inventory.getSellableStock(item), 1);
  assert.equal(inventory.check([item], [lineItem(item, 1)]).ok, true);
  assert.equal(inventory.check([item], [lineItem(item, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', () => {
  const item = product(4, 3);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [lineItem(item, 1)] };
  const db = { products: [item], orders: [order] };

  assert.deepEqual(stockState(item), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(item), { stock: 3, reserved: 3 });

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(stockState(item), { stock: 4, reserved: 3 });
});

test('order lines can use all sellable stock and cancellation restores it once', () => {
  const item = product(6, 3);
  const order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [lineItem(item, 1), lineItem(item, 2)]
  };
  const db = { products: [item], orders: [order] };
  const largerCart = [lineItem(item, 2), lineItem(item, 2)];
  const exactAccepted = inventory.check(db.products, order.items).ok;
  const excessAccepted = inventory.check(db.products, largerCart).ok;

  inventory.reserve(db.products, order.items);
  const afterReserve = stockState(item);
  const cancelled = orders.cancel(db, order.id).ok;
  const afterCancel = stockState(item);
  const cancelledAgain = orders.cancel(db, order.id).ok;

  assert.deepEqual({
    exactAccepted, excessAccepted, afterReserve, cancelled, afterCancel, cancelledAgain,
    afterSecondCancel: stockState(item)
  }, {
    exactAccepted: true,
    excessAccepted: false,
    afterReserve: { stock: 3, reserved: 3 },
    cancelled: true,
    afterCancel: { stock: 6, reserved: 3 },
    cancelledAgain: false,
    afterSecondCancel: { stock: 6, reserved: 3 }
  });
});
