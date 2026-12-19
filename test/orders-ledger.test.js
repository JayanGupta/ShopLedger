const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    {id: 1001, date: '28/12/2021', customer: 'Walk-in'},
    {id: 1004, date: '30/01/2022', customer: 'Asha', status: 'pending', coupon: 'SAVE10'},
    {id: 1008, date: '15/03/2022', customer: 'Meera Joshi', status: 'completed'},
    {id: 1007, date: '04/03/2022', customer: 'Meera Joshi', status: 'cancelled'},
    {id: 1002, date: '01/01/2022', customer: 'Asha', status: 'completed'},
    {id: 1006, date: '01/02/2022', customer: 'Ravi'}
  ] };
}

function khataDb() {
  return {
    customers: [{id: 7, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, creditLimit: 5000, balance: 1232.01}],
    settlements: [], nextSettlementId: 501
  };
}
const ids = rows => rows.map(o => o.id);

test('CURRENT BEHAVIOUR: day-first lexical chronology is incorrect', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1004,1001,1008,1007,1006,1002]);
});
test('CURRENT BEHAVIOUR: January date range incorrectly includes February, March and December', () => {
  assert.deepEqual(ids(orders.list(orderDb(), {from: '2022-01-01', to: '2022-01-31'})),
    [1004,1001,1008,1007,1006,1002]);
});
test('CURRENT BEHAVIOUR: text settlement concatenates totals', () => {
  const db = khataDb();
  assert.equal(ledger.recordSettlement(db, '7', '500').ok, true);
  assert.equal(db.customers[0].totalSettled, '1200500');
  assert.equal(db.customers[0].balance, -1198067.99);
});
