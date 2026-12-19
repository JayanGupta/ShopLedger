const assert = require('node:assert/strict');
const test = require('node:test');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return {
    id: 6,
    sku: 'DRY-001',
    name: 'Ghee',
    hsn: '0405',
    price: 100,
    stock,
    reserved
  };
}

function orderLine({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function stockState({ stock, reserved }) {
  return { stock, reserved };
}

test('CURRENT BEHAVIOUR: one requested unit is accepted when one is sellable', () => {
  const ghee = product(1);
  assert.deepEqual(inventory.check([ghee], [orderLine(ghee, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: two requested units are rejected when one is sellable', () => {
  const ghee = product(1);
  assert.equal(inventory.check([ghee], [orderLine(ghee, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: a zero-quantity line passes when one is sellable', () => {
  const ghee = product(1);
  assert.deepEqual(inventory.check([ghee], [orderLine(ghee, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock four with three reserved allows only one sellable unit', () => {
  const spice = { ...product(4, 3), id: 11, sku: 'SPC-001', name: 'Chilli powder' };
  assert.equal(inventory.getSellableStock(spice), 1);
  assert.equal(inventory.check([spice], [orderLine(spice, 1)]).ok, true);
  assert.equal(inventory.check([spice], [orderLine(spice, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock and preserves reservations', () => {
  const ghee = product(4, 3);
  const order = { id: 1007, status: 'pending', items: [orderLine(ghee, 1)] };
  const db = { products: [ghee], orders: [order] };

  assert.deepEqual(stockState(ghee), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(ghee), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(stockState(ghee), { stock: 4, reserved: 3 });
});

test('REGRESSION: checkout accepts the last sellable unit with or without wholesale holds', () => {
  const ghee = product(1);
  const spice = { ...product(4, 3), id: 11, sku: 'SPC-001', name: 'Chilli powder' };
  const lines = [orderLine(ghee, 1), orderLine(spice, 1)];

  assert.deepEqual(inventory.check([ghee, spice], lines), { ok: true });
  inventory.reserve([ghee, spice], lines);
  assert.equal(inventory.getSellableStock(ghee), 0);
  assert.deepEqual(stockState(spice), { stock: 3, reserved: 3 });
  assert.equal(inventory.getSellableStock(spice), 0);
  assert.equal(inventory.check([spice], [orderLine(spice, 1)]).ok, false);
});

test('REGRESSION: checkout compares cumulative quantities for repeated product lines', () => {
  const ghee = product(4, 1);
  assert.equal(inventory.check([ghee], [orderLine(ghee, 2), orderLine(ghee, 2)]).ok, false);
  assert.equal(inventory.check([ghee], [orderLine(ghee, 2), orderLine(ghee, 1)]).ok, true);
  assert.deepEqual(stockState(ghee), { stock: 4, reserved: 1 });
});

test('REGRESSION: cancelling a pending order restores each line and reverses Khata once', () => {
  const ghee = product(4, 1);
  const oil = { ...product(6, 2), id: 4, sku: 'OIL-001', name: 'Sunflower oil' };
  const customer = { id: 8, openingBalance: 25, totalBilled: 250, totalSettled: 10, balance: 265 };
  const order = {
    id: 1007,
    status: 'pending',
    paymentMode: 'khata',
    customerId: customer.id,
    total: 100,
    items: [orderLine(ghee, 1), orderLine(oil, 2), orderLine(ghee, 1)]
  };
  const db = { products: [ghee, oil], orders: [order], customers: [customer] };

  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(ghee), { stock: 2, reserved: 1 });
  assert.deepEqual(stockState(oil), { stock: 4, reserved: 2 });

  assert.equal(orders.cancel(db, order.id, 'Workshop test').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'Workshop test');
  assert.deepEqual(stockState(ghee), { stock: 4, reserved: 1 });
  assert.deepEqual(stockState(oil), { stock: 6, reserved: 2 });
  assert.equal(customer.totalBilled, 150);
  assert.equal(customer.balance, 165);

  assert.deepEqual(orders.cancel(db, order.id, 'Second attempt'), {
    ok: false,
    error: 'Order #1007 is already cancelled'
  });
  assert.equal(order.cancelReason, 'Workshop test');
  assert.deepEqual(stockState(ghee), { stock: 4, reserved: 1 });
  assert.deepEqual(stockState(oil), { stock: 6, reserved: 2 });
  assert.equal(customer.totalBilled, 150);
  assert.equal(customer.balance, 165);
});
