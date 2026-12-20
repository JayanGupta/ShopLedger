'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function order(id, date) {
  return { id, date, status: 'completed', customer: 'Customer ' + id };
}

function customerDb() {
  return {
    nextSettlementId: 1,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Asha',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders and settlements use real dates and numeric amounts', function () {
  const db = { orders: [
    order(1, '15/03/2022'), order(2, '30/01/2022'), order(3, '28/12/2021')
  ] };
  assert.deepEqual(orders.list(db).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-03-15' }).map(o => o.id), [1, 2]);
  const customer = customerDb();
  const result = ledger.recordSettlement(customer, 7, '500', 'cash');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(ledger.recordSettlement(customerDb(), 7, 'bad').ok, false);
});

test('orders.list sorts mixed DD/MM/YYYY dates by real date', function () {
  const db = { orders: [
    order(1, '15/03/2022'),
    order(2, '30/01/2022'),
    order(3, '28/12/2021')
  ] };
  assert.deepEqual(orders.list(db).map(o => o.id), [1, 2, 3]);
});

test('ISO from/to filters compare real dates inclusively', function () {
  const db = { orders: [
    order(1, '15/03/2022'),
    order(2, '30/01/2022'),
    order(3, '28/12/2021')
  ] };
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-03-15' }).map(o => o.id), [1, 2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO-looking values and otherwise preserves trimmed text', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement subtracts amount from balance', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement is converted to a number before updating balance', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero, negative, and non-numeric settlement amounts are rejected', function () {
  for (const amount of [0, -1, 'not-a-number']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});
