const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const inventory = require('../lib/inventory');
const ledger = require('../lib/ledger');
const dates = require('../lib/dates');

const history = { orders: ['31/12/2021', '02/01/2022', '01/02/2022'].map(date => ({ date })) };
const products = () => [{ id: 1, stock: 10, reserved: 3 }];

test('history across years', () => {
  assert.deepEqual(orders.list(history).map(o => o.date), ['01/02/2022', '02/01/2022', '31/12/2021']);
});

test('inclusive date range', () => {
  const rows = orders.list(history, { from: '2021-12-31', to: '2022-01-02' });
  assert.deepEqual(rows.map(o => o.date), ['02/01/2022', '31/12/2021']);
});

test('Khata payment from browser', () => {
  const customer = { id: 1, totalBilled: 2000, totalSettled: 1200 };
  const db = { customers: [customer], nextSettlementId: 1 };
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.settlement.amount, 500);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 300);
});

test('exact sellable stock', () => {
  assert.equal(inventory.check(products(), [{ id: 1, qty: 7 }]).ok, true);
  assert.equal(inventory.check(products(), [{ id: 1, qty: 8 }]).ok, false);
});

test('cancellation of a Khata sale', () => {
  const customer = { id: 2, totalBilled: 0, totalSettled: 0 };
  const db = { products: products(), customers: [customer], orders: [], nextOrderId: 1 };
  const items = [{ id: 1, qty: 4 }];
  assert.ok(ledger.chargeOrderToKhata(db, 2, 100).ok);
  inventory.reserve(db.products, items);
  assert.equal(db.products[0].stock, 6);
  const order = orders.add(db, { items, total: 100, paymentMode: 'khata', customerId: 2 });
  assert.ok(orders.cancel(db, order.id).ok);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.equal(customer.balance, 0);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(db.products[0].stock, 10);
});

test('fiscal year still uses Indian dates', () => {
  assert.equal(dates.getFiscalYear('2022-03-31'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
});

test('invalid payments leave ledger unchanged', () => {
  for (const amount of ['abc', Infinity, -1, 0, true, '0.001']) {
    const db = { customers: [{ id: 1, totalSettled: 0 }] };
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, { customers: [{ id: 1, totalSettled: 0 }] });
  }
});

test('repeated product lines cannot oversell', () => {
  assert.equal(inventory.check(products(), [{ id: 1, qty: 4 }, { id: '1', qty: 4 }]).ok, false);
});
