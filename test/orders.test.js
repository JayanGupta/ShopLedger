const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helper');

test('orders are listed newest first and filtered by date', async function (t) {
  const app = await startApp(t);
  const ids = async function (q) {
    return (await app.get('/api/orders' + q)).map(function (o) { return o.id; });
  };
  assert.deepEqual(await ids(''), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
  assert.deepEqual(await ids('?from=2022-01-01&to=2022-01-31'), [1004, 1003, 1002]);
  assert.deepEqual(await ids('?from=2022-02-18'), [1008, 1007, 1006]);
  assert.deepEqual(await ids('?to=2022-01-05'), [1002, 1001]);
  assert.deepEqual(await ids('?from=2021-12-28&to=2022-01-14'), [1003, 1002, 1001]);
  assert.deepEqual(await ids('?from=01/03/2022'), [1008, 1007]);

  await app.post('/api/orders', { items: [{ id: 3, qty: 1 }] });
  await app.post('/api/orders', { items: [{ id: 3, qty: 1 }] });
  assert.deepEqual((await ids('')).slice(0, 3), [1010, 1009, 1008]);
});
