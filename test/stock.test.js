const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');

// Keep the copy under the project so Node can resolve the installed dependencies.
// The copied store resolves its database relative to its own directory.
const root = path.resolve(__dirname, '..');
const copy = fs.mkdtempSync(path.join(root, '.stock-test-'));
const database = path.join(copy, 'data', 'db.json');
let server;

before(async () => {
  for (const name of ['lib', 'routes', 'config.js', 'server.js']) {
    fs.cpSync(path.join(root, name), path.join(copy, name), { recursive: true });
  }
  fs.mkdirSync(path.dirname(database));
  server = require(path.join(copy, 'server.js')).listen(0, '127.0.0.1');
  await once(server, 'listening');
});

beforeEach(() => {
  fs.copyFileSync(path.join(__dirname, 'stock-fixture.json'), database);
});

after(async () => {
  if (server?.listening) {
    server.close();
    await once(server, 'close');
  }
  fs.rmSync(copy, { recursive: true });
});

function read() {
  return JSON.parse(fs.readFileSync(database, 'utf8'));
}

async function post(suffix, body, expectedStatus) {
  const url = 'http://127.0.0.1:' + server.address().port + '/api/orders' + suffix;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  assert.equal(response.status, expectedStatus, result.error || 'Unexpected HTTP status');
  return result;
}

function stock(db, sku) {
  const { stock, reserved } = db.products.find(p => p.sku === sku);
  return [stock, reserved];
}

for (const [sku, id, remaining] of [['DRY-001', 6, 0], ['SPC-001', 11, 3]]) {
  test(sku + ': sell the last available unit and protect reservations', async () => {
    assert.deepEqual(stock(read(), sku), [remaining + 1, remaining]);
    await post('', { items: [{ id, qty: 1 }] }, 201);
    const sold = read();
    assert.deepEqual(stock(sold, sku), [remaining, remaining]);
    await post('', { items: [{ id, qty: 1 }] }, 409);
    assert.deepEqual(read(), sold);
  });
}

for (const [name, items] of [
  ['excess quantity', [{ id: 6, qty: 2 }]],
  ['reserved units', [{ id: 11, qty: 2 }]],
  ['zero stock', [{ id: 10, qty: 1 }]],
  ['duplicate lines exceeding sellable stock', [{ id: 4, qty: 10 }, { id: '4', qty: 9 }]]
]) {
  test('reject ' + name + ' without writing', async () => {
    const original = read();
    await post('', { items }, 409);
    assert.deepEqual(read(), original);
  });
}

test('pending #1007 restores physical quantities without changing reservations', async () => {
  assert.equal(read().orders[0].status, 'pending');
  await post('/1007/cancel', {}, 200);
  const db = read();
  assert.deepEqual([stock(db, 'DRY-001'), stock(db, 'OIL-001')], [[3, 0], [24, 4]]);
});

test('Khata reversal and cancellation audit happen only once', async () => {
  const order = await post('/1007/cancel', { reason: 'Returned' }, 200);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'Returned');
  assert.ok(order.cancelledAt);
  const cancelled = read();
  assert.equal(cancelled.customers[0].totalBilled, 0);
  assert.equal(cancelled.customers[0].balance, 200);
  assert.deepEqual(cancelled.auditLog.map(e => e.action), ['ORDER_CANCELLED']);
  await post('/1007/cancel', {}, 400);
  assert.deepEqual(read(), cancelled);
});

test('completed cash order with duplicate lines can be cancelled in full', async () => {
  const original = read();
  const items = [{ id: 4, qty: 8 }, { id: 4, qty: 10 }];
  const order = await post('', { items }, 201);
  assert.equal(order.status, 'completed');
  assert.deepEqual(stock(read(), 'OIL-001'), [4, 4]);
  await post('/' + order.id + '/cancel', {}, 200);
  const db = read();
  assert.deepEqual(db.products, original.products);
  assert.deepEqual(db.customers, original.customers);
  assert.deepEqual(db.auditLog.map(e => e.action), ['ORDER_CANCELLED', 'ORDER_CREATED']);
});

test('missing order cannot be cancelled', async () => {
  const original = read();
  await post('/9999/cancel', {}, 400);
  assert.deepEqual(read(), original);
});
