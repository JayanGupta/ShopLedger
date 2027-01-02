'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');
const inventory = require('../lib/inventory');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('Ticket 1: mixed HSN slabs and capped coupon match checkout', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 2 },
      { id: 2, name: 'Ghee', hsn: '0405', price: 480, qty: 2 },
      { id: 3, name: 'Tea', hsn: '0902', price: 300, qty: 1 }
    ]
  };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[field], billed[field], field);
  }
  assert.equal(billed.discount, 150);
  assert.deepEqual(printed.rows.map((row) => [row.gstPercent, row.lineTax]),
    billed.lines.map((line) => [line.gstPercent, line.tax]));
});

test('Ticket 2: order history sorts chronologically across months and years', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' },
    { id: 1007, date: '04/03/2022' }
  ] };
  assert.deepEqual(orders.list(db).map((order) => order.id), [1008, 1007, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-31' })
    .map((order) => order.id), [1004]);
  assert.deepEqual(orders.list(db, { from: '30/01/2022', to: '04/03/2022' })
    .map((order) => order.id), [1007, 1004]);
});

test('Ticket 2: invalid date ranges do not match orders', () => {
  const db = { orders: [{ id: 1, date: '28/02/2022' }] };
  assert.equal(dates.normalizeDateKey('29/02/2022'), '');
  assert.equal(dates.normalizeDateKey('29/02/2024'), '2024-02-29');
  assert.deepEqual(orders.list(db, { to: '2022-02-30' }), []);
});

test('Ticket 2: a string settlement updates the numeric Khata balance', () => {
  const db = {
    customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    settlements: [], nextSettlementId: 501
  };
  const result = ledger.recordSettlement(db, 1, '500', 'upi');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
});

test('Ticket 2: invalid settlements leave the ledger unchanged', () => {
  const db = { customers: [{ id: 1, totalSettled: 1200 }], settlements: [], nextSettlementId: 501 };
  for (const amount of [0, -1, '', 'abc', Infinity, null, true]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.deepEqual(db.settlements, []);
  assert.equal(db.nextSettlementId, 501);
});

test('Ticket 3: sell the last sellable unit without consuming reserved stock', () => {
  const products = [{ id: 1, name: 'Chilli', stock: 4, reserved: 3 }];
  const items = [{ id: 1, qty: 1 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 3);
  assert.equal(inventory.getSellableStock(products[0]), 0);
  assert.equal(inventory.check(products, items).ok, false);
  inventory.release(products, items);
  assert.equal(products[0].stock, 4);
  assert.equal(products[0].reserved, 3);
});

test('Ticket 3: duplicate product lines cannot exceed sellable stock', () => {
  const products = [{ id: 1, name: 'Ghee', stock: 3, reserved: 1 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }, { id: 1, qty: 1 }]).ok, false);
  for (const qty of [0, -1, 1.5, NaN]) {
    assert.equal(inventory.check(products, [{ id: 1, qty }]).ok, false);
  }
});

test('Ticket 3: cancelling a Khata order restores stock and reverses billing once', () => {
  const db = {
    products: [{ id: 1, name: 'Ghee', stock: 5, reserved: 1 }],
    customers: [{ id: 1, openingBalance: 100, totalBilled: 0, totalSettled: 50, creditLimit: 1000 }],
    orders: [{ id: 7, status: 'pending', paymentMode: 'khata', customerId: 1, total: 200,
      items: [{ id: 1, qty: 2 }] }]
  };
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 200).ok, true);
  assert.equal(orders.cancel(db, 7, 'Customer request').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.products[0].reserved, 1);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(db.customers[0].balance, 50);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.customers[0].balance, 50);
});
