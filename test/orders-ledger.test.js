const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');
const dates = require('../lib/dates');
const history = ['15/03/2022','30/01/2022','28/12/2021'].map((date,id) => ({date,id}));
const list = filters => orders.list({orders:history}, filters).map(o => o.id);
test('history order', () => assert.deepEqual(list(), [0,1,2]));
test('ISO range', () => {
  assert.deepEqual(list({from:'2022-01-30',to:'2022-03-15'}), [0,1]);
});
test('date key', () => {
  for (const value of ['15/03/2022','2022-03-15']) assert.equal(dates.normalizeDateKey(value),'2022-03-15');
});
function settle(amount) {
  const customer = {id:1,totalSettled:1200,totalBilled:2432.01,balance:1232.01};
  const db = {customers:[customer],nextSettlementId:1};
  return ledger.recordSettlement(db,1,amount);
}
test('numeric payment', () => assert.equal(settle(500).customer.balance,732.01));
test('string payment', () => assert.equal(settle('500').customer.balance,732.01));
test('nonnumeric payment', () => assert.equal(settle('bad').ok,false));
test('reject zero and negative', () => {
  for (const n of [0,-1]) assert.equal(settle(n).ok,false);
});

test('fiscal year still starts in April', () => {
  assert.equal(dates.getFiscalYear('31/03/2024'),'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'),'FY24-25');
});
test('invalid payments leave the account untouched', () => {
  for (const amount of [Infinity,NaN,'Infinity',' ',true,[1],null,'-1','500abc']) {
    const db = {customers:[{id:1,totalSettled:1200,balance:1232.01}],nextSettlementId:1};
    const original = structuredClone(db);
    assert.equal(ledger.recordSettlement(db,1,amount).ok,false);
    assert.deepEqual(db,original);
  }
});
