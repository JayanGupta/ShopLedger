'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

// All fixtures are in-memory. data/db.json is never read or written.

function makeOrder(id, date) {
  return {
    id: id,
    date: date,
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'completed',
    items: [],
    coupon: '',
    subtotal: 0,
    discount: 0,
    tax: 0,
    total: 0
  };
}

function makeDb() {
  return {
    nextOrderId: 1009,
    nextSettlementId: 505,
    products: [],
    orders: [
      makeOrder(1001, '28/12/2021'),
      makeOrder(1002, '05/01/2022'),
      makeOrder(1004, '30/01/2022'),
      makeOrder(1007, '04/03/2022'),
      makeOrder(1008, '15/03/2022')
    ],
    customers: [
      {
        id: 1,
        name: 'Meera Joshi',
        phone: '98230 11420',
        type: 'Retail',
        gstin: '',
        creditLimit: 5000,
        openingBalance: 450,
        totalBilled: 1982.01,
        totalSettled: 1200,
        balance: 1232.01
      }
    ],
    settlements: [],
    auditLog: []
  };
}

function ids(list) {
  return list.map((o) => o.id);
}

function eqMoney(actual, expected, label) {
  const a = Number(Number(actual).toFixed(2));
  const b = Number(Number(expected).toFixed(2));
  assert.equal(a, b, label || a + ' != ' + b);
}

test('orders.list: default order is newest first by real date', () => {
  const list = orders.list(makeDb(), {});
  assert.deepEqual(ids(list), [1008, 1007, 1004, 1002, 1001]);
});

test('orders.list: from/to passed as YYYY-MM-DD (date picker) return the right range', () => {
  const list = orders.list(makeDb(), { from: '2022-01-01', to: '2022-02-01' });
  assert.deepEqual(ids(list), [1004, 1002]);
});

test('orders.list: from/to passed as DD/MM/YYYY return the same range', () => {
  const list = orders.list(makeDb(), { from: '01/01/2022', to: '31/01/2022' });
  assert.deepEqual(ids(list), [1004, 1002]);
});

test('orders.list: from/to boundaries are inclusive and filters can target one day', () => {
  assert.deepEqual(ids(orders.list(makeDb(), { from: '2022-01-05', to: '2022-01-05' })), [1002]);
  assert.deepEqual(ids(orders.list(makeDb(), { from: '2021-12-28', to: '2021-12-28' })), [1001]);
  assert.deepEqual(ids(orders.list(makeDb(), { from: '2022-03-01', to: '2022-03-31' })), [1008, 1007]);
});

test('dates.toSortableKey: DD/MM/YYYY and YYYY-MM-DD produce the same YYYYMMDD key', () => {
  assert.equal(dates.toSortableKey('15/03/2022'), '20220315');
  assert.equal(dates.toSortableKey('2022-03-15'), '20220315');
  assert.equal(dates.toSortableKey('28/12/2021'), '20211228');
  assert.equal(dates.toSortableKey('2022-1-5'), '20220105');
  assert.equal(dates.toSortableKey(''), '');
});

test('dates.normalizeDateKey: keeps DD/MM/YYYY and converts YYYY-MM-DD', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('ledger.recordSettlement: numeric ₹500 updates Meera to ₹732.01', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'Part payment');

  assert.equal(result.ok, true);
  eqMoney(result.customer.totalSettled, 1700);
  eqMoney(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(db.settlements.length, 1);
  assert.equal(db.settlements[0].id, 505);
  assert.equal(db.nextSettlementId, 506);
  eqMoney(ledger.listCustomers(db)[0].balance, 732.01);
});

test('ledger.recordSettlement: string "500" is coerced to a number (not concatenated)', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'From JSON body');

  assert.equal(result.ok, true);
  eqMoney(result.customer.totalSettled, 1700);
  eqMoney(result.customer.balance, 732.01);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.settlement.amount, 500);
  eqMoney(db.settlements[0].amount, 500);
});

test('ledger.recordSettlement: decimal amounts are rounded to paise', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, 250.5, 'cash', '');

  assert.equal(result.ok, true);
  eqMoney(result.customer.totalSettled, 1450.5);
  eqMoney(result.customer.balance, 981.51);
});

test('ledger.recordSettlement: 0, negative, empty and non-numeric amounts are rejected', () => {
  const badAmounts = [0, -5, 'abc', '', null, undefined, '0', NaN];

  for (const amount of badAmounts) {
    const db = makeDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', '');

    assert.equal(result.ok, false, 'amount ' + String(amount) + ' should be rejected');
    assert.match(result.error, /amount/i);
    eqMoney(db.customers[0].totalSettled, 1200);
    eqMoney(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('ledger.recordSettlement: booleans, arrays and objects are rejected (no loose Number coercion)', () => {
  const badAmounts = [true, false, [500], { amount: 500 }];

  for (const amount of badAmounts) {
    const db = makeDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', '');

    assert.equal(result.ok, false, 'amount ' + JSON.stringify(amount) + ' should be rejected');
    assert.match(result.error, /must be a number/);
    eqMoney(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('ledger.recordSettlement: amounts that round to zero paise are rejected', () => {
  for (const amount of [0.001, 0.004, '0.001']) {
    const db = makeDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', '');

    assert.equal(result.ok, false, 'amount ' + String(amount) + ' should be rejected');
    eqMoney(db.customers[0].totalSettled, 1200);
    eqMoney(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }

  const db = makeDb();
  const rounded = ledger.recordSettlement(db, 1, 0.005, 'cash', '');
  assert.equal(rounded.ok, true);
  assert.equal(rounded.settlement.amount, 0.01);
});

test('ledger.recordSettlement: unknown customer is rejected and no settlement is stored', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 999, 500, 'cash', '');

  assert.equal(result.ok, false);
  assert.match(result.error, /Customer not found/);
  assert.equal(db.settlements.length, 0);
});
