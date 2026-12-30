const test = require('node:test');
const assert = require('node:assert/strict');
const store = require('../lib/store');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const inventory = require('../lib/inventory');

test('GST audit reconciles all eight stored orders', () => {
  const audit = reports.getGstReconciliation(store.read());
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  assert.equal(audit.totalDelta, 0);
  for (const row of audit.rows) {
    assert.equal(row.invoiceDiscount, row.ledgerDiscount, '#' + row.orderId);
    assert.equal(row.invoiceTax, row.ledgerTax, '#' + row.orderId);
    assert.equal(row.invoiceTotal, row.ledgerTotal, '#' + row.orderId);
  }
});

test('SAVE10 discounts the taxable base and respects the ₹150 cap', () => {
  const db = store.read();
  const order = orders.get(db, 1002);
  const bill = invoice.computeInvoiceFigures(order);
  assert.deepEqual([bill.subtotal, bill.discount, bill.tax, bill.total], [1020, 102, 45.90, 963.90]);
  assert.deepEqual(bill.rows.map(r => [r.line, r.gstPercent, r.lineTax]), [[640, 5, 28.80], [380, 5, 17.10]]);
  const html = invoice.render(order);
  assert.match(html, /₹963\.90/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  const capped = invoice.computeInvoiceFigures(orders.get(db, 1004));
  assert.deepEqual([capped.discount, capped.tax, capped.total], [150, 104.50, 2194.50]);
});

test('mixed HSN slabs and flat coupon retain per-line GST and the paise split', () => {
  const db = store.read();
  const figures = id => invoice.computeInvoiceFigures(orders.get(db, id));
  assert.deepEqual(figures(1001).rows.map(r => r.gstPercent), [18, 5]);
  assert.deepEqual(figures(1007).rows.map(r => r.gstPercent), [12, 5]);
  const flat = figures(1003);
  assert.deepEqual(flat.rows.map(r => r.lineTax), [27.30, 22.05]);
  assert.deepEqual([flat.cgst, flat.sgst], [24.68, 24.67]);
});

test('history is newest first without reordering stored orders', () => {
  const db = store.read();
  const original = db.orders.slice();
  assert.deepEqual(orders.list(db).map(o => o.id), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
  assert.deepEqual(db.orders, original);
});

test('inclusive ranges cross months and years in both input formats', () => {
  const db = store.read();
  const ids = filters => orders.list(db, filters).map(o => o.id);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-02-02' }), [1005, 1004]);
  assert.deepEqual(ids({ from: '28/12/2021', to: '05/01/2022' }), [1002, 1001]);
  assert.deepEqual(ids({ from: '2022-03-01' }), [1008, 1007]);
  assert.deepEqual(ids({ to: '2022-01-05' }), [1002, 1001]);
  assert.deepEqual(ids({ from: '2022-01-01', search: 'meera', status: 'completed' }), [1006]);
});

test('equivalent dates compare equally and fiscal years still turn in April', () => {
  const db = { orders: [{ date: '31/03/2022' }, { date: '2022-04-01' }, { date: '01/04/2022' }] };
  assert.deepEqual(orders.list(db), [db.orders[1], db.orders[2], db.orders[0]]);
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('a form payment of "500" leaves Meera owing ₹732.01', () => {
  const db = store.read();
  const result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(ledger.listCustomers(db).find(c => c.id === 1).balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('numeric payments add to a string total and round to paise', () => {
  const db = store.read();
  const customer = ledger.findCustomer(db, 1);
  customer.totalSettled = '1200.10';
  ledger.recordSettlement(db, 1, 0.20);
  assert.equal(customer.totalSettled, 1200.30);
  assert.equal(customer.balance, 1231.71);
});

test('invalid payments leave balances, entries and IDs untouched', () => {
  const db = store.read();
  const before = structuredClone(db);
  for (const amount of ['abc', '500x', 'Infinity', Infinity, NaN, '', ' ', 0, -5, true, [500], null]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
  }
  assert.deepEqual(db, before);
});

for (const sku of ['DRY-001', 'SPC-001']) {
  test(sku + ' allows exactly one sellable unit and protects reservations', () => {
    const { products } = store.read();
    const product = products.find(p => p.sku === sku);
    const reserved = product.reserved;
    const last = [{ id: product.id, qty: 1 }];
    assert.equal(inventory.getSellableStock(product), 1);
    assert.equal(inventory.check(products, [{ id: product.id, qty: 2 }]).ok, false);
    assert.equal(inventory.check(products, last).ok, true);
    assert.equal(inventory.check(products, last.concat(last)).ok, false);
    inventory.reserve(products, last);
    assert.equal(product.stock, reserved);
    assert.equal(product.reserved, reserved);
    assert.equal(inventory.check(products, last).ok, false);
  });
}

test('cancelling #1007 restores both products and reverses Khata exactly once', () => {
  const db = store.read();
  const ghee = inventory.find(db.products, 6);
  const oil = inventory.find(db.products, 4);
  const customer = ledger.findCustomer(db, 4);
  assert.equal(orders.get(db, 1007).status, 'pending');
  assert.equal(orders.cancel(db, '1007').ok, true);
  assert.equal(orders.get(db, 1007).status, 'cancelled');
  assert.deepEqual([ghee.stock, oil.stock], [3, 24]);
  assert.deepEqual([ghee.reserved, oil.reserved], [0, 4]);
  assert.deepEqual([customer.totalBilled, customer.balance], [0, 200]);
  const after = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, after);
});
