const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

test('POS lifecycle with an isolated database', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  process.env.SHOPLEDGER_DB = path.join(dir, 'db.json');
  delete process.env.SHOPLEDGER_ADMIN_KEY;
  const seed = {
    products: [{ id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 640, stock: 2, reserved: 1 }],
    customers: [{ id: 1, name: 'Buyer', creditLimit: 1000, totalSettled: 0 }]
  };
  fs.writeFileSync(process.env.SHOPLEDGER_DB, JSON.stringify(seed));
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  async function api(url, body, status = 200) {
    const response = await fetch(base + '/api/' + url, body ? {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    } : {});
    assert.equal(response.status, status, url);
    return response.json();
  }

  const cart = { items: [{ id: 1, qty: 1 }], coupon: 'save10', paymentMode: 'khata', customerId: 1 };
  for (const qty of [0, -1, 0.5, '1x', null]) {
    for (const endpoint of ['orders', 'pricing/preview']) {
      await api(endpoint, { items: [{ id: 1, qty }] }, 400);
    }
  }
  await api('orders', { ...cart, status: 'cancelled' }, 400);
  await api('orders', { ...cart, customerId: 55 }, 400);
  await api('customers/1/settle', { amount: 'bad' }, 400);
  assert.deepEqual(JSON.parse(fs.readFileSync(process.env.SHOPLEDGER_DB)), seed);
  assert.equal((await fetch(base + '/api/admin/export')).status, 403);

  const preview = await api('pricing/preview', cart);
  const order = await api('orders', cart, 201);
  assert.equal(order.total, 604.8);
  assert.deepEqual(order.lines, preview.totals.lines);
  assert.equal((await api('customers')).customers[0].balance, 604.8);
  await api('orders', cart, 409);
  const config = require('../config');
  config.coupons.SAVE10.active = false;
  config.tax.hsnSlabs['1006'] = 18;
  const html = await (await fetch(base + '/orders/' + order.id + '/invoice')).text();
  assert.ok(html.includes('₹604.80') && html.includes('5%') && html.includes('₹28.80'));
  assert.equal((await api('reports/gst-reconciliation')).mismatchCount, 0);

  const cancel = 'orders/' + order.id + '/cancel';
  await api(cancel, {});
  await api(cancel, {}, 400);
  assert.equal((await api('products'))[0].sellable, 1);
  assert.equal((await api('customers')).customers[0].balance, 0);
});
