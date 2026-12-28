const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const store = require('../lib/store');

async function setup(t, db) {
  t.mock.method(store, 'read', () => db);
  t.mock.method(store, 'write', () => {});
  const app = express();
  app.use(express.json());
  app.use('/api', require('../routes/customers'));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await require('node:events').once(server, 'listening');
  return (path, body) => fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('settlement audit records the amount actually credited', async t => {
  const db = {
    customers: [{ id: 1, name: 'Buyer', totalBilled: 100 }],
    nextSettlementId: 1, auditLog: []
  };
  const post = await setup(t, db);
  const response = await post('customers/1/settle', { amount: '12.346' });
  assert.equal(response.status, 201);
  assert.equal(db.customers[0].totalSettled, 12.35);
  assert.match(db.auditLog[0].details, /12\.35 via/);
});
