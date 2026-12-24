'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const store = require('../lib/store');
const app = require('../server');

function cloneSeedDb() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8');
  return JSON.parse(raw);
}

test('inventory.check allows purchasing the last sellable unit and respects wholesale reservations', () => {
  const db = cloneSeedDb();

  // DRY-001 (id: 6): stock 1, reserved 0 -> sellable 1
  assert.deepEqual(inventory.check(db.products, [{ id: 6, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(db.products, [{ id: 6, qty: 2 }]).ok, false);

  // SPC-001 (id: 11): stock 4, reserved 3 -> sellable 1
  assert.deepEqual(inventory.check(db.products, [{ id: 11, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(db.products, [{ id: 11, qty: 2 }]).ok, false);

  // GRN-004 (id: 10): stock 0, reserved 0 -> sellable 0
  assert.equal(inventory.check(db.products, [{ id: 10, qty: 1 }]).ok, false);

  // Duplicate line items for the same SKU must aggregate against sellable stock
  assert.equal(inventory.check(db.products, [{ id: 6, qty: 1 }, { id: 6, qty: 1 }]).ok, false);
});

test('orders.cancel on Pending Order #1007 restores physical stock without altering reserved holds', () => {
  const db = cloneSeedDb();
  const gheeBefore = inventory.find(db.products, 6);
  const oilBefore = inventory.find(db.products, 4);
  const sureshBefore = db.customers.find((c) => c.id === 4);

  assert.equal(gheeBefore.stock, 1);
  assert.equal(oilBefore.stock, 22);
  assert.equal(oilBefore.reserved, 4);
  assert.equal(sureshBefore.balance, 1607);

  const res = orders.cancel(db, 1007, 'Customer cancelled pending order');
  assert.equal(res.ok, true);
  assert.equal(res.order.status, 'cancelled');

  // Order #1007 had qty 2 of id 6 (DRY-001) and qty 2 of id 4 (OIL-001)
  assert.equal(gheeBefore.stock, 3);
  assert.equal(gheeBefore.reserved, 0);
  assert.equal(oilBefore.stock, 24);
  assert.equal(oilBefore.reserved, 4);
  assert.equal(sureshBefore.balance, 200);

  // Re-cancelling must fail without double-restoring stock
  const secondCancel = orders.cancel(db, 1007, 'Duplicate cancel');
  assert.equal(secondCancel.ok, false);
  assert.equal(gheeBefore.stock, 3);
  assert.equal(oilBefore.stock, 24);
});

test('HTTP endpoints: POST /api/orders sells last unit of DRY-001 and SPC-001, and POST /api/orders/1007/cancel restores stock', async (t) => {
  const memoryDb = cloneSeedDb();
  t.mock.method(store, 'read', () => memoryDb);
  t.mock.method(store, 'write', () => {});

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // Sell last sellable unit of DRY-001 (id: 6) and SPC-001 (id: 11)
    const orderRes = await fetch(`http://127.0.0.1:${port}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ id: 6, qty: 1 }, { id: 11, qty: 1 }],
        paymentMode: 'cash'
      })
    });
    assert.equal(orderRes.status, 201);

    const ghee = inventory.find(memoryDb.products, 6);
    const chilli = inventory.find(memoryDb.products, 11);
    assert.equal(ghee.stock, 0);
    assert.equal(inventory.getSellableStock(ghee), 0);
    assert.equal(chilli.stock, 3);
    assert.equal(chilli.reserved, 3);
    assert.equal(inventory.getSellableStock(chilli), 0);

    // Ordering another unit of SPC-001 now fails with 409
    const overOrderRes = await fetch(`http://127.0.0.1:${port}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ id: 11, qty: 1 }],
        paymentMode: 'cash'
      })
    });
    assert.equal(overOrderRes.status, 409);

    // Cancel pending Order #1007 and verify stock restoration
    const cancelRes = await fetch(`http://127.0.0.1:${port}/api/orders/1007/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Test cancellation' })
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = await cancelRes.json();
    assert.equal(cancelled.status, 'cancelled');
    assert.equal(ghee.stock, 2); // 0 + 2 restored from #1007
    assert.equal(inventory.find(memoryDb.products, 4).stock, 24);
    assert.equal(inventory.find(memoryDb.products, 4).reserved, 4);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
