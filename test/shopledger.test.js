const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');
const inventory = require('../lib/inventory');
const fixture = () => structuredClone(require('../data/db.json'));

test('GST audit reconciles all eight original orders', () => {
  const audit = reports.getGstReconciliation(fixture());
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  assert.equal(audit.totalDelta, 0);
});

test('printed #1002 applies SAVE10 before GST', () => {
  const order = orders.get(fixture(), 1002);
  const bill = invoice.computeInvoiceFigures(order);
  assert.deepEqual([bill.discount, bill.tax, bill.total], [102, 45.9, 963.9]);
  assert.match(invoice.render(order), /₹963\.90/);
});

test('#1004 respects coupon cap', () => {
  const bill = invoice.computeInvoiceFigures(orders.get(fixture(), 1004));
  assert.equal(bill.discount, 150);
  assert.equal(bill.total, 2194.5);
});

test('history sorts across years without reordering storage', () => {
  const db = fixture();
  assert.deepEqual(orders.list(db).map(o => o.id), [1008,1007,1006,1005,1004,1003,1002,1001]);
  assert.equal(db.orders[0].id, 1001);
});

test('January range is inclusive and accepts both date formats', () => {
  const ids = (from, to) => orders.list(fixture(), {from, to}).map(o => o.id);
  assert.deepEqual(ids('2022-01-01', '2022-01-31'), [1004,1003,1002]);
  assert.deepEqual(ids('05/01/2022', '2022-01-30'), [1004,1003,1002]);
});

test('Khata adds a form payment numerically and preserves paise', () => {
  const db = fixture();
  ledger.recordSettlement(db, 1, '500');
  const customer = db.customers.find(c => c.id === 1);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  ledger.recordSettlement(db, 1, 0.01);
  assert.equal(customer.balance, 732);
});

test('invalid payments leave the ledger untouched', () => {
  const db = fixture();
  for (const amount of ['bad', Infinity, -1, 0, true, '0.001']) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  assert.deepEqual(db, fixture());
});

test('sell the last unit but preserve reserved units', () => {
  const {products} = fixture();
  for (const sku of ['DRY-001', 'SPC-001']) {
    const {id} = products.find(p => p.sku === sku);
    assert.ok(inventory.check(products, [{id, qty: 1}]).ok);
    assert.equal(inventory.check(products, [{id, qty: 2}]).ok, false);
  }
});

test('duplicate cart rows cannot oversell', () => {
  const products = [{id: 1, stock: 5, reserved: 2}];
  const row = {id: 1, qty: 2};
  assert.equal(inventory.check(products, [row, row]).ok, false);
});

test('cancel #1007 restores physical stock once and reverses Khata', () => {
  const db = fixture();
  const expected = fixture().products;
  for (const line of orders.get(db, 1007).items) {
    inventory.find(expected, line.id).stock += line.qty;
  }
  const customer = db.customers.find(c => c.id === 4);
  const before = customer.totalBilled;
  assert.ok(orders.cancel(db, 1007).ok);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db.products, expected);
  assert.equal(customer.totalBilled, before - 1407);
});
