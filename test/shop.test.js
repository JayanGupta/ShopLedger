const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const store = require('../lib/store');
const app = require('../server');
const dates = require('../lib/dates');

let db, server, url;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/api';
});

after(() => server.close());

beforeEach(t => {
  db = {
    products: [
      { id: 1, stock: 1, reserved: 0, price: 100, hsn: '0405' },
      { id: 2, stock: 4, reserved: 3, price: 120, hsn: '0904' }
    ],
    customers: [{ id: 1, openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    orders: [], settlements: [], nextOrderId: 1, nextSettlementId: 1
  };
  t.mock.method(store, 'read', () => structuredClone(db));
  t.mock.method(store, 'write', data => { db = data; });
});

async function request(path, body, status = 200) {
  const response = await fetch(url + path, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  return result;
}

test('sell the last available units and restore physical stock exactly once', async () => {
  const original = structuredClone(db.products);
  const items = [{ id: 1, qty: 1 }, { id: 2, qty: 1 }];
  await request('/orders', { items, status: 'pending' }, 201);
  assert.deepEqual(db.products.map(p => p.stock), [0, 3]);
  await request('/orders', { items }, 409);
  await request('/orders/1/cancel', {});
  await request('/orders/1/cancel', {}, 400);
  assert.deepEqual(db.products, original);
});

test('duplicate lines cannot consume reserved units', async () => {
  db.products[1].stock = 6;
  const items = [{ id: 2, qty: 2 }, { id: 2, qty: 2 }];
  await request('/orders', { items }, 409);
  assert.equal(db.products[1].stock, 6);
});

test('reject invalid quantities before any Khata, order or stock changes', async () => {
  db.products[0].stock = 10;
  const original = structuredClone(db);
  for (const qty of [0, -1, 1.5, 'invalid', '1x', '', null, undefined, true, [1]]) {
    const items = [{ id: 1, qty: 1 }, { id: 1, qty }];
    await request('/orders', { items, paymentMode: 'khata', customerId: 1 }, 400);
    assert.deepEqual(db, original);
  }
  const order = await request('/orders', { items: [{ id: 1, qty: 3 }] }, 201);
  assert.equal(order.items[0].qty, 3);
  assert.equal(db.products[0].stock, 7);
});

test('history sorts by date then ID and includes both filter boundaries', async () => {
  db.orders = ['28/12/2021', '01/01/2022', '31/01/2022', '15/03/2022', '15/03/2022']
    .map((date, id) => ({ id, date }));
  const all = await request('/orders');
  assert.deepEqual(all.map(o => o.id), [4, 3, 2, 1, 0]);
  const january = await request('/orders?from=2022-01-01&to=2022-01-31');
  assert.deepEqual(january.map(o => o.id), [2, 1]);
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Khata adds form amounts numerically and retains paise', async () => {
  const path = '/customers/1/settle';
  const result = await request(path, { amount: '500' }, 201);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  await request(path, { amount: '0.01' }, 201);
  assert.equal(db.customers[0].balance, 732);
});

test('bad settlement amounts leave balances and settlement history intact', async () => {
  const original = structuredClone(db);
  for (const amount of ['bad', 'Infinity', -10, 0, true, [1], '0.001']) {
    await request('/customers/1/settle', { amount }, 400);
    assert.deepEqual(db, original);
  }
});
