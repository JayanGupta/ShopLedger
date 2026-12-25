const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

const seed = JSON.parse(fs.readFileSync(
  path.join(__dirname, 'fixtures', 'ticket-2-seed.json'), 'utf8'
));

// Every test gets its own copy. No test reads or writes data/db.json.
function freshSeed() {
  return structuredClone(seed);
}

function ids(list) {
  return list.map(order => order.id);
}

function sortedIds(list) {
  return ids(list).sort((a, b) => a - b);
}

test('Listing orders leaves the stored order sequence unchanged', () => {
  const db = freshSeed();
  const before = ids(db.orders);
  orders.list(db, {});
  assert.deepEqual(ids(db.orders), before);
});

test('February filtering excludes other months in either date format', () => {
  for (const [from, to] of [
    ['2022-02-01', '2022-02-28'], ['01/02/2022', '28/02/2022']
  ]) {
    assert.deepEqual(sortedIds(orders.list(freshSeed(), { from, to })), [1005, 1006]);
  }
});

test('String settlements are stored as numeric payments', () => {
  const db = freshSeed();
  const result = ledger.recordSettlement(db, 1, '100', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1300);
  assert.equal(result.customer.balance, 1132.01);
  assert.equal(result.settlement.amount, 100);
});

test('REGRESSION: newest orders come first across months and years', () => {
  assert.deepEqual(ids(orders.list(freshSeed(), {})),
    [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
});

test('REGRESSION: sorting a cross-year subset is chronological', () => {
  const db = freshSeed();
  db.orders = db.orders.filter(order => [1001, 1002, 1005].includes(order.id));
  assert.deepEqual(ids(orders.list(db, {})), [1005, 1002, 1001]);
});

test('REGRESSION: date ranges include both endpoints', () => {
  const result = orders.list(freshSeed(), { from: '2022-02-02', to: '2022-02-18' });
  assert.deepEqual(sortedIds(result), [1005, 1006]);
  const local = orders.list(freshSeed(), { from: '02/02/2022', to: '18/02/2022' });
  assert.deepEqual(sortedIds(local), [1005, 1006]);
});

test('REGRESSION: ranges with no matching dates are empty', () => {
  assert.deepEqual(orders.list(freshSeed(), { from: '2020-01-01', to: '2020-01-31' }), []);
});

test('combined search and status filters use AND semantics', () => {
  const db = freshSeed();
  assert.deepEqual(sortedIds(orders.list(db, { search: 'save10', status: 'completed' })), [1002, 1004]);
  assert.deepEqual(orders.list(db, { search: 'Test Customer 1', status: 'pending' }), []);
  assert.deepEqual(sortedIds(orders.list(db, { search: 'Test Customer 1', status: 'completed' })), [1001, 1006]);
});

for (const amount of [100, '100']) {
  test('REGRESSION: settlement accepts ' + typeof amount + ' amount', () => {
    const db = freshSeed();
    const result = ledger.recordSettlement(db, 1, amount, 'cash');
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1300);
    assert.equal(result.customer.balance, 1132.01);
    assert.equal(result.settlement.amount, 100);
    assert.equal(db.settlements[0].amount, 100);
  });
}

for (const [label, amount] of [
  ['zero', 0], ['negative', -1], ['nonnumeric', 'abc'],
  ['positive infinity', Infinity], ['negative infinity', -Infinity], ['NaN', NaN]
]) {
  test('REGRESSION: reject ' + label + ' settlement without mutation', () => {
    const db = freshSeed();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount, 'cash');
    assert.equal(result.ok, false);
    assert.deepEqual(db, before);
  });
}


test('Repeated decimal settlements retain exact monetary totals', () => {
  const db = freshSeed();
  const first = ledger.recordSettlement(db, 2, 0.1, 'cash');
  const second = ledger.recordSettlement(db, 2, '0.2', 'cash');
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(second.customer.totalSettled, 200.3);
  assert.equal(second.customer.balance, 119.7);
  assert.deepEqual(db.settlements.slice(0, 2).map(entry => entry.amount), [0.2, 0.1]);
});

test('Reject payments outside the safe monetary range without mutation', () => {
  for (const amount of [1e306, 1e100, Number.MAX_SAFE_INTEGER]) {
    const db = freshSeed();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 2, amount, 'cash');
    assert.equal(result.ok, false);
    assert.match(result.error, /safe monetary range/i);
    assert.deepEqual(db, before);
  }
});

test('Reject accumulated totals outside the safe monetary range without mutation', () => {
  const db = freshSeed();
  db.customers.find(customer => customer.id === 2).totalSettled = 90071992547409;
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 2, 1, 'cash');
  assert.equal(result.ok, false);
  assert.match(result.error, /safe monetary range/i);
  assert.deepEqual(db, before);
});

test('Reject unsafe balance calculations without mutation', () => {
  const db = freshSeed();
  db.customers.find(customer => customer.id === 2).openingBalance = 1e306;
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 2, 1, 'cash');
  assert.equal(result.ok, false);
  assert.match(result.error, /safe monetary range/i);
  assert.deepEqual(db, before);
});

test('Reject an unsafe settlement sequence without mutation', () => {
  const db = freshSeed();
  db.nextSettlementId = Number.MAX_SAFE_INTEGER;
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 2, 1, 'cash');
  assert.equal(result.ok, false);
  assert.match(result.error, /settlement sequence/i);
  assert.deepEqual(db, before);
});
