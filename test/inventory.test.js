const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helper');

const stock = async function (app, id) {
  const p = (await app.get('/api/products')).find(function (x) { return x.id === id; });
  return [p.stock, p.reserved, p.sellable];
};
const buy = async function (app, id, qty) {
  return (await app.post('/api/orders', { items: [{ id: id, qty: qty }] })).status;
};

test('the last sellable unit can be sold, but no more', async function (t) {
  const app = await startApp(t);
  assert.equal(await buy(app, 6, 2), 409);
  assert.equal(await buy(app, 6, 1), 201);
  assert.deepEqual(await stock(app, 6), [0, 0, 0]);
  assert.equal(await buy(app, 6, 1), 409);

  assert.equal(await buy(app, 11, 1), 201);
  assert.deepEqual(await stock(app, 11), [3, 3, 0]);
  assert.equal(await buy(app, 11, 1), 409);
});

test('cancelling returns items to stock once and reverses the khata charge', async function (t) {
  const app = await startApp(t);
  assert.equal((await app.post('/api/orders/1007/cancel')).body.status, 'cancelled');
  assert.deepEqual(await stock(app, 6), [3, 0, 3]);
  assert.deepEqual(await stock(app, 4), [24, 4, 20]);
  const c = (await app.get('/api/customers')).customers.find(function (x) { return x.id === 4; });
  assert.deepEqual([c.totalBilled, c.balance], [0, 200]);

  assert.equal((await app.post('/api/orders/1007/cancel')).status, 400);
  assert.deepEqual(await stock(app, 6), [3, 0, 3]);
});

test('repeated product lines cannot exceed sellable stock', async function (t) {
  const app = await startApp(t);
  const res = await app.post('/api/orders', {
    items: [{ id: 6, qty: 1 }, { id: 6, qty: 1 }]
  });
  assert.equal(res.status, 409);
  assert.deepEqual(await stock(app, 6), [1, 0, 1]);

  const allowed = await app.post('/api/orders', {
    items: [{ id: 4, qty: 1 }, { id: 4, qty: 1 }]
  });
  assert.equal(allowed.status, 201);
});
