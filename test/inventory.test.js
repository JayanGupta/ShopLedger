const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1,
    sku: 'SKU-1',
    name: 'Last Sellable Unit',
    price: 100,
    stock,
    reserved
  };
}

function item() {
  return {
    id: 1,
    sku: 'SKU-1',
    name: 'Last Sellable Unit',
    hsn: '1006',
    price: 100,
    qty: 1
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts qty 1 when sellable stock is exactly 1', () => {
  const result = inventory.check([product(1, 0)], [{ id: 1, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [{ id: 1, qty: 2 }]);
  assert.equal(result.ok, false);
  assert.equal(result.msg, 'Last Sellable Unit is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [{ id: 1, qty: 0 }]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check treats stock 4 reserved 3 as one sellable unit', () => {
  const one = inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]);
  const zero = inventory.check([product(4, 3)], [{ id: 1, qty: 0 }]);
  assert.equal(one.ok, true);
  assert.equal(zero.ok, true);
});

test('CURRENT BEHAVIOUR: reserve changes stock and cancel restores a route-shaped line item', () => {
  const p = product(4, 3);
  const orderLine = item();
  const db = {
    products: [p],
    orders: [{
      id: 9001,
      status: 'pending',
      date: '15/03/2022',
      customer: 'Walk-in',
      paymentMode: 'cash',
      customerId: null,
      items: [orderLine],
      total: 100
    }]
  };

  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  const cancelled = orders.cancel(db, 9001, 'Test cancellation');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });

  const secondCancel = orders.cancel(db, 9001, 'Repeated cancellation');
  assert.equal(secondCancel.ok, false);
  assert.equal(secondCancel.error, 'Order #9001 is already cancelled');
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

test('CORRECT BEHAVIOUR: exact sellable quantity can be sold and cancellation restores it once', () => {
  const exact = inventory.check([product(1, 0)], [{ id: 1, qty: 1 }]);
  const tooMany = inventory.check([product(1, 0)], [{ id: 1, qty: 2 }]);
  assert.deepEqual(exact, { ok: true });
  assert.equal(tooMany.ok, false);

  const p = product(4, 3);
  const db = {
    products: [p],
    orders: [{
      id: 9002,
      status: 'pending',
      date: '15/03/2022',
      customer: 'Walk-in',
      paymentMode: 'cash',
      customerId: null,
      items: [item()],
      total: 100
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(p.stock, 3);
  assert.equal(orders.cancel(db, 9002, 'Test cancellation').ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 9002, 'Repeated cancellation').ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
