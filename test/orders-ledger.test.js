const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDates(filters) {
  const db = {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
  return orders.list(db, filters).map(order => order.date);
}

function meeraLedger() {
  return {
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 1000,
      totalBilled: 1432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: order history sorts newest first by calendar date', () => {
  assert.deepEqual(orderDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: ISO picker bounds include matching calendar dates', () => {
  assert.deepEqual(orderDates({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(orderDates({ to: '2022-03-15' }), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(orderDates({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns YYYY-MM-DD', () => {
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-01-30'), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera’s balance to ₹732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: a string settlement is applied as a numeric payment', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: zero and negative settlements leave the ledger unchanged', () => {
  for (const amount of [0, -500]) {
    const db = meeraLedger();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false, String(amount));
    assert.deepEqual(db, meeraLedger());
  }
});

test('CURRENT BEHAVIOUR: invalid settlements leave the ledger unchanged', () => {
  for (const amount of ['invalid', 'Infinity', '', true, [], null]) {
    const db = meeraLedger();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.deepEqual(db, meeraLedger());
  }
});

test('date-picker range and JSON settlement reflect the order dates and payment', () => {
  const db = meeraLedger();
  const payment = JSON.parse('{"amount":"500"}');
  const result = ledger.recordSettlement(db, 1, payment.amount);

  assert.deepEqual({
    dates: orderDates({ from: '2022-01-30', to: '2022-03-15' }),
    ok: result.ok,
    totalSettled: db.customers[0].totalSettled,
    balance: db.customers[0].balance
  }, {
    dates: ['15/03/2022', '30/01/2022'],
    ok: true,
    totalSettled: 1700,
    balance: 732.01
  });
});
