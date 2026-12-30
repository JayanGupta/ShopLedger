const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const fixture = require('./history-fixture.json');

// Copy the app so lib/store.js resolves only the disposable database.
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(root, '.history-test-'));
const dbFile = path.join(dir, 'data', 'db.json');
const raw = () => fs.readFileSync(dbFile, 'utf8');
const read = () => JSON.parse(raw());
let server, api;

before(async () => {
  for (const name of ['server.js', 'config.js', 'lib', 'routes']) {
    fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  }
  fs.mkdirSync(path.dirname(dbFile));
  server = require(path.join(dir, 'server.js')).listen(0, '127.0.0.1');
  await once(server, 'listening');
  api = 'http://127.0.0.1:' + server.address().port + '/api';
});
beforeEach(() => fs.writeFileSync(dbFile, JSON.stringify(fixture)));
after(async () => {
  if (server?.listening) {
    server.close();
    await once(server, 'close');
  }
  fs.rmSync(dir, { recursive: true });
});

for (const [name, filters, ids] of [
  ['seed orders newest first across years', {}, [1008,1007,1006,1005,1004,1003,1002,1001]],
  ['inclusive cross-month range', { from: '2022-01-30', to: '2022-02-18' }, [1006,1005,1004]],
  ['same day in stored format', { from: '05/01/2022', to: '05/01/2022' }, [1002]],
  ['start only', { from: '2022-03-04' }, [1008,1007]],
  ['end only', { to: '2022-01-05' }, [1002,1001]],
  ['date with status and ID search', { from: '2022-02-18', status: 'completed', search: '100' }, [1008,1006]],
  ['date with customer search', { from: '2022-01-01', search: 'meera' }, [1006]],
  ['date with coupon search', { to: '2022-01-14', search: 'save10' }, [1002]]
]) {
  test(name, async () => {
    const res = await fetch(api + '/orders?' + new URLSearchParams(filters));
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).map(o => o.id), ids);
    assert.deepEqual(read(), fixture);
  });
}

async function settle(amount, id = fixture.customers[0].id) {
  return fetch(api + '/customers/' + id + '/settle', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, mode: 'cash', note: 'Received' })
  });
}

for (const amount of ['500', 500]) {
  test('Meera Joshi settlement via ' + typeof amount, async () => {
    const original = read().customers[0];
    assert.deepEqual([original.totalSettled, original.balance], [1200, 1232.01]);
    const res = await settle(amount);
    assert.equal(res.status, 201);
    const { customer, settlement } = await res.json();
    assert.deepEqual([customer.totalSettled, customer.balance], [1700, 732.01]);
    assert.equal(settlement.amount, 500);
    assert.equal(settlement.mode, 'cash');
    assert.equal(settlement.note, 'Received');
    const db = read();
    assert.deepEqual(db.customers[0], customer);
    assert.deepEqual(db.settlements[0], settlement);
    assert.equal(db.auditLog[0].action, 'KHATA_SETTLEMENT');
    const listed = await (await fetch(api + '/customers')).json();
    assert.equal(listed.customers[0].balance, 732.01);
  });
}

test('repeated decimal payments persist numeric amounts newest first', async () => {
  for (const amount of [' 0.10 ', 0.20, '10.01']) {
    assert.equal((await settle(amount)).status, 201);
  }
  const db = read();
  assert.equal(db.customers[0].totalSettled, 1210.31);
  assert.equal(db.customers[0].balance, 1221.70);
  assert.deepEqual(db.settlements.map(s => s.amount), [10.01, 0.2, 0.1]);
  assert.equal(db.auditLog.length, 3);
  assert.equal(db.nextSettlementId, fixture.nextSettlementId + 3);
});

test('existing overpayment policy allows credit balances', async () => {
  assert.equal((await settle(1300)).status, 201);
  assert.equal(read().customers[0].balance, -67.99);
});

test('unknown customer is rejected without writing', async () => {
  const before = raw();
  assert.equal((await settle(50, 999)).status, 400);
  assert.equal(raw(), before);
});

for (const amount of [undefined, null, '', '  ', 0, '0', -1, '-0.01', 'abc', '50abc',
  'NaN', 'Infinity', '1e999', '0x10', true, [25], {}, '0.001']) {
  test('reject ' + JSON.stringify(amount) + ' without writing', async () => {
    const before = raw();
    const res = await settle(amount);
    assert.deepEqual([res.status, raw() === before], [400, true]);
  });
}

test('non-finite numbers rejected by ledger before mutation', () => {
  const ledger = require(path.join(dir, 'lib', 'ledger.js'));
  for (const amount of [NaN, Infinity, -Infinity]) {
    const db = read();
    assert.equal(ledger.recordSettlement(db, db.customers[0].id, amount).ok, false);
    assert.deepEqual(db, fixture);
  }
});

test('round once to paise for settlement, balance and audit', async () => {
  assert.equal((await settle('10.005')).status, 201);
  const db = read();
  assert.equal(db.settlements[0].amount, 10.01);
  assert.equal(db.customers[0].totalSettled, 1210.01);
  assert.equal(db.customers[0].balance, 1222);
  assert.match(db.auditLog[0].details, /10\.01 via CASH/);
});
