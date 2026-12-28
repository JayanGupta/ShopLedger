const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helper');

const customer = async function (app, id) {
  const c = (await app.get('/api/customers')).customers.find(function (x) { return x.id === id; });
  return [c.totalSettled, c.balance];
};

test('settlement amounts sent as text are added as numbers', async function (t) {
  const app = await startApp(t);
  assert.equal((await app.post('/api/customers/1/settle', { amount: '500' })).status, 201);
  assert.deepEqual(await customer(app, 1), [1700, 732.01]);
  await app.post('/api/customers/1/settle', { amount: '0.10' });
  await app.post('/api/customers/1/settle', { amount: 0.2 });
  assert.deepEqual(await customer(app, 1), [1700.3, 731.71]);
});

test('invalid settlement amounts are rejected', async function (t) {
  const app = await startApp(t);
  for (const amount of ['abc', '', '0', '-5', null, 'Infinity', '0.001']) {
    assert.equal((await app.post('/api/customers/1/settle', { amount: amount })).status, 400, String(amount));
  }
  assert.deepEqual(await customer(app, 1), [1200, 1232.01]);
});
