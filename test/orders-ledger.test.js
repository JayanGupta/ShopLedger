const { test } = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 101, date: '15/03/2022' },
      { id: 102, date: '30/01/2022' },
      { id: 103, date: '28/12/2021' },
      { id: 104, date: '16/03/2022' },
      { id: 105, date: '29/01/2022' }
    ]
  };
}

function customerDb() {
  return {
    customers: [
      { id: 1, name: 'Meera', openingBalance: 200, totalBilled: 2232.01, totalSettled: 1200, balance: 1232.01 }
    ],
    settlements: [],
    nextSettlementId: 501
  };
}

test('default order sorts DD/MM/YYYY dates newest first', () => {
  const db = orderDb();

  assert.deepEqual(orders.list(db).map(order => order.id), [104, 101, 102, 105, 103]);
  assert.deepEqual(db.orders.map(order => order.id), [101, 102, 103, 104, 105]);
});

test('orders.list includes both YYYY-MM-DD boundaries within the same month', () => {
  const result = orders.list(orderDb(), { from: '2022-03-15', to: '2022-03-16' });

  assert.deepEqual(result.map(order => order.id), [104, 101]);
});

test('inclusive YYYY-MM-DD range filters DD/MM/YYYY dates across years', () => {
  const result = orders.list(orderDb(), { from: '2021-12-28', to: '2022-03-15' });

  assert.deepEqual(result.map(order => order.id), [101, 102, 105, 103]);
});

test('normalizeDateKey converts ISO dates and trims DD/MM/YYYY dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-16'), '16/03/2022');
  assert.equal(dates.normalizeDateKey(' 16/03/2022 '), '16/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: normalizeDateKey accepts an impossible calendar date', () => {
  assert.equal(dates.normalizeDateKey('2025-02-31'), '31/02/2025');
});

test('recordSettlement with numeric 500 updates the balance and records a settlement', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'Test payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer, db.customers[0]);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.customer.totalBilled, 2232.01);
  assert.equal(db.nextSettlementId, 502);
  assert.deepEqual(db.settlements, [result.settlement]);

  const { date, ...entry } = result.settlement;
  assert.match(date, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.deepEqual(entry, {
    id: 501, customerId: 1, customerName: 'Meera', amount: 500, mode: 'cash', note: 'Test payment'
  });
});

test('recordSettlement with string "500" updates the numeric balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -500]) {
  test('recordSettlement rejects ' + amount + ' without changing the ledger', () => {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);

    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, customerDb());
  });
}

test('recordSettlement rejects "abc" without changing the ledger', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, customerDb());
});

test('sorts December and January across years even when the day numbers match', () => {
  const db = { orders: [{ id: 1, date: '05/12/2021' }, { id: 2, date: '05/01/2022' }] };

  assert.deepEqual(orders.list(db).map(order => order.id), [2, 1]);
});

test('applies one-sided ISO date bounds across months and years', () => {
  const db = orderDb();

  assert.deepEqual(orders.list(db, { from: '2022-01-30' }).map(order => order.id), [104, 101, 102]);
  assert.deepEqual(orders.list(db, { to: '2022-01-29' }).map(order => order.id), [105, 103]);
});

test('accepts a numeric request string when the existing settled total is also a numeric string', () => {
  const db = customerDb();
  db.customers[0].totalSettled = '1200';

  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('recordSettlement totals 0.1 and 0.2 as exactly 0.3', () => {
  const db = customerDb();
  const customer = db.customers[0];
  customer.totalSettled = 0;

  assert.equal(ledger.recordSettlement(db, customer.id, 0.1).ok, true);
  assert.equal(ledger.recordSettlement(db, customer.id, 0.2).ok, true);
  assert.equal(customer.totalSettled, 0.3);
});

test('same-day orders sort by descending numeric ID', () => {
  const db = { orders: [9, 100, 20].map(id => ({ id, date: '15/03/2022' })) };

  assert.deepEqual(orders.list(db).map(order => order.id), [100, 20, 9]);
});

for (const amount of [0.004, '1.005', '1.230']) {
  test('rejects ' + JSON.stringify(amount) + ' without changing the ledger', () => {
    const db = customerDb();

    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerDb());
  });
}

test('accepts one or two decimal places as numbers and strings', () => {
  for (const amount of [0.1, '0.1', 0.29, '0.29', 1234.56, '1234.56']) {
    const result = ledger.recordSettlement(customerDb(), 1, amount);

    assert.equal(result.ok, true);
    assert.equal(result.settlement.amount, Number(amount));
  }
});
