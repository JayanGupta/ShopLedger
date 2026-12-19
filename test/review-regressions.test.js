'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');
const inventory = require('../lib/inventory');
const invoice = require('../lib/invoice');
const tax = require('../lib/tax');

test('dates.normalizeDateKey pads single-digit dates and rejects invalid/malformed strings', () => {
  assert.equal(dates.normalizeDateKey('2/3/2022'), '2022-03-02');
  assert.equal(dates.normalizeDateKey('2022-3-2'), '2022-03-02');
  assert.equal(dates.normalizeDateKey('aa/bb/2022'), '');
  assert.equal(dates.normalizeDateKey('2022-03-15T12:00:00Z'), '');
  assert.equal(dates.normalizeDateKey('2022/03/15'), '');
  assert.equal(dates.normalizeDateKey('32/13/2021'), '');
  assert.equal(dates.normalizeDateKey('2021-02-31'), '');
  assert.equal(dates.normalizeDateKey({}), '');
  assert.equal(dates.getFiscalYear('aa/bb/2022'), 'FY21-22');
});

test('orders.list handles same-date descending id tie-breaker, excludes empty dates when filtered, and ignores whitespace bounds', () => {
  const db = {
    orders: [
      { id: 1001, date: '15/03/2022', status: 'completed' },
      { id: 1005, date: '15/03/2022', status: 'completed' },
      { id: 1002, date: '', status: 'completed' },
      { id: 1003, status: 'completed' },
      { id: 1004, date: '2/3/2022', status: 'completed' }
    ]
  };
  const filtered = orders.list(db, { from: '2022-03-01', to: '2022-03-31' });
  assert.deepEqual(filtered.map((o) => o.id), [1005, 1001, 1004]);

  const toOnly = orders.list(db, { to: '2022-03-31' });
  assert.deepEqual(toOnly.map((o) => o.id), [1005, 1001, 1004]);

  const wsBounds = orders.list(db, { from: '   ', to: '   ' });
  assert.equal(wsBounds.length, 5);

  const badBound = orders.list(db, { from: 'invalid' });
  assert.deepEqual(badBound, []);
});

test('orders.cancel fails safely without mutating status when inventory or items are invalid and supports missing items', () => {
  const badDb = {
    products: null,
    orders: [{ id: 1, status: 'pending', items: [{ id: 1, qty: 1 }] }]
  };
  const r1 = orders.cancel(badDb, 1, 'test');
  assert.equal(r1.ok, false);
  assert.equal(badDb.orders[0].status, 'pending');

  const noItemsDb = {
    products: [],
    orders: [{ id: 2, status: 'pending' }]
  };
  const r2 = orders.cancel(noItemsDb, 2, 'ok\nreason');
  assert.equal(r2.ok, true);
  assert.equal(r2.order.status, 'cancelled');
  assert.equal(r2.order.cancelReason, 'ok reason');
});

test('ledger.recordSettlement rejects non-decimal strings, invalid modes, non-string notes, and corrupt totals', () => {
  const makeDb = (overrides = {}) => ({
    nextSettlementId: 500,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01,
      ...overrides
    }]
  });

  for (const bad of ['0x10', '0b101', '0o10', '1e5', '+500', '.5', '100.', '500.129', true, [500]]) {
    const db = makeDb();
    assert.equal(ledger.recordSettlement(db, 1, bad, 'upi').ok, false, `Expected rejection for ${String(bad)}`);
    assert.equal(db.settlements.length, 0);
  }

  const badModeDb = makeDb();
  assert.equal(ledger.recordSettlement(badModeDb, 1, 500, 123).ok, false);
  assert.equal(ledger.recordSettlement(badModeDb, 1, 500, 'crypto').ok, false);
  assert.equal(badModeDb.customers[0].totalSettled, 1200);

  const badNoteDb = makeDb();
  assert.equal(ledger.recordSettlement(badNoteDb, 1, 500, 'upi', { bad: true }).ok, false);

  const corruptDb = makeDb({ totalSettled: 'corrupt' });
  const corruptRes = ledger.recordSettlement(corruptDb, 1, 100, 'upi');
  assert.equal(corruptRes.ok, false);
  assert.match(corruptRes.error, /corrupted/i);

  const okDb = makeDb();
  const okRes = ledger.recordSettlement(okDb, 1, ' 500 ', 'UPI', 'line1\nline2');
  assert.equal(okRes.ok, true);
  assert.equal(okRes.settlement.amount, 500);
  assert.equal(okRes.settlement.mode, 'upi');
  assert.equal(okRes.settlement.note, 'line1 line2');
  assert.equal(okRes.customer.balance, 732.01);
});

test('ledger.chargeOrderToKhata enforces creditLimit === 0', () => {
  const db = {
    customers: [{ id: 1, name: 'Zero Limit', creditLimit: 0, openingBalance: 0, totalBilled: 0, totalSettled: 0, balance: 0 }]
  };
  assert.equal(ledger.chargeOrderToKhata(db, 1, 10).ok, false);
});

test('inventory.check fails closed on NaN stock/reserved and rejects non-decimal/non-int qty; release supports productId fallback', () => {
  assert.equal(inventory.getSellableStock({ stock: 'bad', reserved: 0 }), 0);
  assert.equal(inventory.check([{ id: 1, name: 'Bad', stock: 'bad', reserved: 0 }], [{ id: 1, qty: 1 }]).ok, false);

  const products = [{ id: 1, name: 'Good', stock: 5, reserved: 0 }];
  for (const badQty of [0, -1, 1.5, NaN, Infinity, true, [1], '0x2', '1e1', 'abc']) {
    assert.equal(inventory.check(products, [{ id: 1, qty: badQty }]).ok, false, `Expected rejection for qty ${String(badQty)}`);
  }

  inventory.release(products, [{ productId: 1, qty: 2 }, { id: 1, qty: 'bad' }, null]);
  assert.equal(products[0].stock, 7);
});

test('invoice.render handles string prices, missing totals, and escapes quotes/ids; tax.getRateForItem ignores prototype keys', () => {
  const html = invoice.render({
    id: '10<script>',
    date: '15/03/2022',
    status: 'completed',
    paymentMode: 'cash',
    items: [{ name: 'A"B\'C', sku: 'S1', hsn: '1006', qty: 1, price: '100' }]
  });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('A&quot;B&#39;C'));
  assert.ok(!html.includes('₹NaN'));

  assert.equal(tax.getRateForItem({ hsn: 'toString' }), 0.18);
  assert.equal(tax.getRateForItem({ hsn: 'constructor' }), 0.18);
});
