'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function productWithStock(stock, reserved) {
  return {
    id: Symbol('synthetic-product'),
    name: 'Synthetic Product',
    stock,
    reserved
  };
}

function orderLine(product, qty) {
  return { id: product.id, qty };
}

function cancellationDb(product, order, customer) {
  return {
    products: product ? [product] : [],
    orders: [order],
    customers: customer ? [customer] : []
  };
}

test('REGRESSION: exactly one available unit is purchasable', () => {
  const product = productWithStock(1, 0);
  const result = inventory.check([product], [orderLine(product, 1)]);

  // Correct behavior is to allow quantity equal to sellable stock.
  assert.equal(result.ok, true);
});

test('REGRESSION: one unit after reservations is purchasable', () => {
  const product = productWithStock(4, 3);
  const result = inventory.check([product], [orderLine(product, 1)]);

  // Correct behavior is to allow one unit when 4 physical - 3 reserved = 1 sellable.
  assert.equal(result.ok, true);
});

test('REGRESSION: quantity above sellable stock is rejected', () => {
  const product = productWithStock(4, 3);
  const result = inventory.check([product], [orderLine(product, 2)]);

  assert.equal(result.ok, false);
});

test('REGRESSION: zero physical and sellable stock is rejected', () => {
  const product = productWithStock(0, 0);
  const result = inventory.check([product], [orderLine(product, 1)]);

  assert.equal(result.ok, false);
});

test('REGRESSION: duplicate lines within stock are accepted and deduct their total', () => {
  const product = productWithStock(5, 0);
  const items = [orderLine(product, 2), orderLine(product, 2)];

  assert.equal(inventory.check([product], items).ok, true);
  inventory.reserve([product], items);

  assert.equal(product.stock, 1);
  assert.equal(product.reserved, 0);
});

test('REGRESSION: duplicate lines totaling more than stock are rejected', () => {
  const product = productWithStock(5, 0);
  const items = [orderLine(product, 3), orderLine(product, 3)];

  // Correct behavior rejects the aggregate quantity of 6 against stock of 5.
  assert.equal(inventory.check([product], items).ok, false);
});

test('REGRESSION: cancelling a pending order restores physical stock using saved item id', () => {
  const product = productWithStock(10, 0);
  const item = orderLine(product, 3);
  const order = {
    id: 'synthetic-order',
    status: 'pending',
    paymentMode: 'cash',
    items: [item]
  };
  const db = cancellationDb(product, order);

  // Simulate order creation's physical-stock deduction in memory.
  inventory.reserve(db.products, order.items);
  assert.equal(product.stock, 7);

  const result = orders.cancel(db, order.id);

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  // Correct cancellation restores physical stock while preserving reserved stock.
  assert.equal(product.stock, 10);
  assert.equal(product.reserved, 0);
});

test('REGRESSION: repeated cancellation restores stock only once', () => {
  const product = productWithStock(10, 0);
  const order = {
    id: 'synthetic-order',
    status: 'pending',
    paymentMode: 'cash',
    items: [orderLine(product, 3)]
  };
  const db = cancellationDb(product, order);
  inventory.reserve(db.products, order.items);

  const first = orders.cancel(db, order.id);
  const stockAfterFirst = product.stock;
  const second = orders.cancel(db, order.id);

  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(product.stock, 10);
  assert.equal(stockAfterFirst, 10);
});

test('REGRESSION: an already-cancelled order is rejected without inventory changes', () => {
  const product = productWithStock(7, 0);
  const order = {
    id: 'synthetic-order',
    status: 'cancelled',
    paymentMode: 'cash',
    items: [orderLine(product, 3)]
  };
  const db = cancellationDb(product, order);

  const result = orders.cancel(db, order.id);

  assert.equal(result.ok, false);
  assert.equal(product.stock, 7);
  assert.equal(product.reserved, 0);
});

test('CURRENT BEHAVIOUR: non-cancelled statuses are not restricted from cancellation', () => {
  for (const status of ['completed', 'other']) {
    const product = productWithStock(5, 0);
    const order = {
      id: 'synthetic-order',
      status,
      paymentMode: 'cash',
      items: []
    };
    const result = orders.cancel(cancellationDb(product, order), order.id);

    assert.equal(result.ok, true);
    assert.equal(result.order.status, 'cancelled');
  }
});

test('REGRESSION: cancelling a Khata order reverses its debit', () => {
  const customerId = Symbol('synthetic-customer');
  const customer = {
    id: customerId,
    name: 'Synthetic Customer',
    openingBalance: 0,
    totalBilled: 0,
    totalSettled: 0
  };
  const order = {
    id: 'synthetic-order',
    status: 'pending',
    paymentMode: 'khata',
    customerId,
    total: 300,
    items: []
  };
  const db = cancellationDb(null, order, customer);

  assert.equal(ledger.chargeOrderToKhata(db, customerId, order.total).ok, true);
  assert.equal(customer.totalBilled, 300);
  assert.equal(customer.balance, 300);

  const result = orders.cancel(db, order.id);

  assert.equal(result.ok, true);
  assert.equal(customer.totalBilled, 0);
  assert.equal(customer.balance, 0);
});

test('REGRESSION: repeated Khata cancellation cannot reverse the debit twice', () => {
  const customerId = Symbol('synthetic-customer');
  const customer = {
    id: customerId,
    name: 'Synthetic Customer',
    openingBalance: 0,
    totalBilled: 0,
    totalSettled: 0
  };
  const order = {
    id: 'synthetic-order',
    status: 'pending',
    paymentMode: 'khata',
    customerId,
    total: 300,
    items: []
  };
  const db = cancellationDb(null, order, customer);
  ledger.chargeOrderToKhata(db, customerId, order.total);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(customer.totalBilled, 0);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.equal(customer.totalBilled, 0);
  assert.equal(customer.balance, 0);
});
