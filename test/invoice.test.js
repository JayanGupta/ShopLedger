const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const fixture = require('./invoice-fixture.json');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(root, '.invoice-test-'));
const database = path.join(dir, 'data', 'db.json');
let server, base;

before(async () => {
  for (const name of ['server.js', 'config.js', 'lib', 'routes']) {
    fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  }
  fs.mkdirSync(path.dirname(database));
  server = require(path.join(dir, 'server.js')).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
beforeEach(() => fs.writeFileSync(database, JSON.stringify(fixture)));
after(async () => {
  if (server?.listening) {
    server.close();
    await once(server, 'close');
  }
  fs.rmSync(dir, { recursive: true });
});

async function checkHtml(order) {
  const res = await fetch(base + '/orders/' + order.id + '/invoice');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const html = await res.text();
  assert.ok(html.includes('INV-' + order.id));
  assert.ok(html.includes('window.print()'));
  const displayed = [...html.matchAll(/<td[^>]*>(-?)₹([\d.]+)<\/td>/g)];
  const summary = displayed.slice(order.items.length * 2).map(m => Number(m[1] + m[2]));
  const expected = [order.subtotal, order.tax];
  if (order.discount) expected.push(-order.discount);
  expected.push(order.total);
  assert.deepEqual(summary, expected);
  assert.doesNotMatch(html, /Reconciliation Notice/);
  return html;
}

// Expected GST rates and amounts per stored line, in invoice order.
const cases = [
  [1001, [[18,50.40],[5,16.50]]],
  [1002, [[5,28.80],[5,17.10]]],
  [1003, [[12,27.30],[18,22.05]]],
  [1004, [[5,104.50]]],
  [1005, [[5,30.40],[18,61.56]]],
  [1006, [[12,102.60],[18,53.01]]],
  [1007, [[12,108],[5,19]]],
  [1008, [[18,25.20],[18,64.80]]]
];
const paise = n => Math.round(n * 100);
for (const [id, lines] of cases) {
  test('printable invoice and recorded amounts #' + id, async () => {
    const order = fixture.orders.find(o => o.id === id);
    const html = await checkHtml(order);
    const f = invoice.computeInvoiceFigures(order);
    for (const key of ['subtotal', 'discount', 'tax', 'total']) assert.equal(f[key], order[key]);
    assert.deepEqual(f.rows.map(r => [r.gstPercent, r.lineTax]), lines);
    const rendered = [...html.matchAll(/<td class="r">(\d+)%<\/td><td class="r">₹([\d.]+)<\/td><td class="r"><strong>₹([\d.]+)/g)];
    assert.deepEqual(rendered.map(m => [+m[1], +m[2], +m[3]]),
      f.rows.map(r => [r.gstPercent, r.lineTax, r.line]));
    assert.equal(f.rows.reduce((s,r) => s + paise(r.line), 0), paise(order.subtotal));
    assert.equal(f.rows.reduce((s,r) => s + paise(r.lineTax), 0), paise(order.tax));
    assert.equal(paise(f.cgst) + paise(f.sgst), paise(f.tax));
    assert.equal(paise(f.subtotal) - paise(f.discount) + paise(f.tax), paise(f.total));
  });
}

test('SAVE10 amount and discount cap', () => {
  const [a,b] = [1002,1004].map(id => invoice.computeInvoiceFigures(fixture.orders.find(o => o.id === id)));
  assert.deepEqual([a.total,a.tax,a.discount,b.discount], [963.90,45.90,102,150]);
});

async function audit() {
  const res = await fetch(base + '/api/reports/gst-reconciliation');
  assert.equal(res.status, 200);
  return res.json();
}

test('GST Audit checks all eight recorded orders', async () => {
  const result = await audit();
  assert.equal(result.totalChecked, 8);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.ok(result.rows.every(r => r.matched));
});

test('new FLAT50 checkout with three GST rates and odd paise', async () => {
  const res = await fetch(base + '/api/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [1,7,8].map(id => ({ id, qty: 1 })), coupon: 'FLAT50' })
  });
  assert.equal(res.status, 201);
  const order = await res.json();
  assert.deepEqual([order.subtotal, order.discount, order.tax, order.total], [1040,50,84.15,1074.15]);
  await checkHtml(order);
  const f = invoice.computeInvoiceFigures(order);
  assert.deepEqual(f.rows.map(r => r.lineTax), [30.46,29.70,23.99]);
  assert.deepEqual([f.cgst, f.sgst], [42.08,42.07]);
  assert.equal((await audit()).rows.find(r => r.orderId === order.id).matched, true);
});

test('retired coupon and changed catalog price preserve stored transaction', async () => {
  const db = structuredClone(fixture);
  const order = db.orders.find(o => o.id === 1002);
  order.coupon = 'RETIRED';
  db.products[0].price = 999;
  fs.writeFileSync(database, JSON.stringify(db));
  const html = await checkHtml(order);
  assert.ok(html.includes('₹640.00'));
  assert.deepEqual(invoice.computeInvoiceFigures(order).rows.map(r => r.lineTax), [28.80,17.10]);
});

test('stored rate overrides current HSN, including zero', () => {
  const f = invoice.computeInvoiceFigures({ items: [
    { price: 100, qty: 1, hsn: '0902', gstRate: 0 },
    { price: 100, qty: 1, hsn: '0902', gstRate: 0.05 }
  ] });
  assert.deepEqual(f.rows.map(r => r.lineTax), [0,5]);
});

test('GST Audit and invoice still warn on inconsistent recorded values', () => {
  const order = structuredClone(fixture.orders.at(-1));
  order.total += 1;
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 1);
  assert.match(invoice.render(order), /Reconciliation Notice/);
  order.total -= 1;
  order.tax += 1;
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 1);
  assert.match(invoice.render(order), /Reconciliation Notice/);
  order.tax -= 1;
  delete order.items[0].hsn;
  assert.match(invoice.render(order), /Line 1 has no recorded GST rate/);
});
