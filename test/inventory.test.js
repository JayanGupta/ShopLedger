'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

// All fixtures are in-memory. data/db.json is never read or written.

function makeProducts() {
  return [
    {
      id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', category: 'Dairy & Ghee',
      hsn: '0405', price: 450, stock: 1, reserved: 0, reorderLevel: 5
    },
    {
      id: 11, sku: 'SPC-001', name: 'Byadgi Kashmiri Chilli Powder 500g', category: 'Oils & Spices',
      hsn: '0904', price: 220, stock: 4, reserved: 3, reorderLevel: 10
    },
    {
      id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', category: 'Oils & Spices',
      hsn: '1512', price: 190, stock: 22, reserved: 4, reorderLevel: 12
    }
  ];
}

// Order line shape exactly as routes/orders.js stores it (id, sku, name, hsn, price, qty).
function line(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

function makeCancelDb() {
  const products = [
    {
      id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', category: 'Dairy & Ghee',
      hsn: '0405', price: 450, stock: 10, reserved: 0, reorderLevel: 5
    },
    {
      id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', category: 'Oils & Spices',
      hsn: '1512', price: 190, stock: 22, reserved: 4, reorderLevel: 12
    }
  ];

  return {
    nextOrderId: 1008,
    nextSettlementId: 501,
    products: products,
    orders: [
      {
        id: 1007,
        date: '04/03/2022',
        customer: 'Suresh Deshmukh',
        customerId: 4,
        paymentMode: 'cash',
        status: 'pending',
        items: [line(products[0], 2), line(products[1], 2)],
        coupon: '',
        subtotal: 1280,
        discount: 0,
        tax: 127,
        total: 1407
      }
    ],
    customers: [],
    settlements: [],
    auditLog: []
  };
}

function productById(products, id) {
  return products.find((p) => p.id === id);
}

test('inventory.getSellableStock: subtracts reserved and never goes negative', () => {
  const products = makeProducts();
  assert.equal(inventory.getSellableStock(productById(products, 6)), 1);
  assert.equal(inventory.getSellableStock(productById(products, 11)), 1);
  assert.equal(inventory.getSellableStock({ stock: 0, reserved: 5 }), 0);
  assert.equal(inventory.getSellableStock(null), 0);
});

test('inventory.check: exactly the last sellable unit can be sold (qty === sellable)', () => {
  const products = makeProducts();
  assert.deepEqual(inventory.check(products, [{ id: 6, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 11, qty: 1 }]), { ok: true });
});

test('inventory.check: zero, negative and non-numeric quantities are rejected', () => {
  const products = makeProducts();

  for (const qty of [0, -1, NaN, 'abc']) {
    const result = inventory.check(products, [{ id: 6, qty: qty }]);
    assert.equal(result.ok, false, 'qty ' + String(qty) + ' should be rejected');
    assert.match(result.msg, /Invalid quantity/);
  }
});

test('inventory.reserve: a non-positive quantity never increases stock', () => {
  const products = makeProducts();
  const ghee = productById(products, 6);

  inventory.reserve(products, [{ id: 6, qty: 0 }]);
  inventory.reserve(products, [{ id: 6, qty: -5 }]);

  assert.equal(ghee.stock, 1);
});

test('inventory.check: qty greater than sellable is rejected with the remaining count', () => {
  const products = makeProducts();

  const ghee = inventory.check(products, [{ id: 6, qty: 2 }]);
  assert.equal(ghee.ok, false);
  assert.match(ghee.msg, /A2 Gir Cow Ghee 500ml/);
  assert.match(ghee.msg, /1 sellable available/);

  const chilli = inventory.check(products, [{ id: 11, qty: 2 }]);
  assert.equal(chilli.ok, false);
  assert.match(chilli.msg, /Byadgi Kashmiri Chilli Powder 500g/);
  assert.match(chilli.msg, /1 sellable available/);
});

test('inventory.check: duplicate lines for one product are validated together', () => {
  const products = makeProducts();
  const result = inventory.check(products, [{ id: 6, qty: 1 }, { id: 6, qty: 1 }]);

  assert.equal(result.ok, false);
  assert.match(result.msg, /0 sellable available/);
});

test('inventory.check: unknown product is rejected', () => {
  const result = inventory.check(makeProducts(), [{ id: 999, qty: 1 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /Unknown product 999/);
});

test('inventory.reserve then orders.cancel: stock is restored exactly once', () => {
  const db = makeCancelDb();
  const ghee = productById(db.products, 6);
  const oil = productById(db.products, 4);

  assert.equal(ghee.stock, 10);
  assert.equal(oil.stock, 22);
  assert.equal(ghee.reserved, 0);
  assert.equal(oil.reserved, 4);

  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(ghee.stock, 8);
  assert.equal(oil.stock, 20);

  const first = orders.cancel(db, 1007, 'Customer changed mind');
  assert.equal(first.ok, true);
  assert.equal(first.order.status, 'cancelled');
  assert.equal(ghee.stock, 10);
  assert.equal(oil.stock, 22);
  assert.equal(ghee.reserved, 0);
  assert.equal(oil.reserved, 4);

  const second = orders.cancel(db, 1007, 'Again');
  assert.equal(second.ok, false);
  assert.match(second.error, /already cancelled/);
  assert.equal(ghee.stock, 10, 'cancelling twice must not double-credit stock');
  assert.equal(oil.stock, 22, 'cancelling twice must not double-credit stock');
});
