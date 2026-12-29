'use strict';

const { test, expect, ROLE_NAMES } = require('../fixtures/shopledger');
const { postWithCsrf, productOrder } = require('./helpers');

const staff = ['Cashier', 'Finance', 'Manager', 'Administrator'];
const canCreate = ['Cashier', 'Manager', 'Administrator'];
const canCancel = ['Manager', 'Administrator'];
const canSettle = staff;
const canDashboard = ['Manager', 'Administrator'];
const canGst = ['Finance', 'Administrator'];

for (const role of ROLE_NAMES) {
  test.describe('CHAR-RBAC-' + role + ': active API route behavior', () => {
    test.use({ role });

    test('pins current response and ownership behavior across business endpoints', async ({ authenticated, api }) => {
      expect(authenticated.role).toBe(role);
      const allowed = roles => roles.includes(role);
      const read = async path => (await api.get(path)).status();

      expect(await read('/api/products')).toBe(200);
      expect(await read('/api/coupons')).toBe(200);
      expect(await read('/api/orders')).toBe(200);
      expect(await read('/api/orders/201')).toBe(200);
      expect(await read('/api/orders/202')).toBe(role === 'Customer' ? 404 : 200);
      expect(await read('/api/customers')).toBe(200);
      if (role === 'Customer') expect(await read('/orders/202/invoice')).toBe(404);

      const created = await postWithCsrf(api, '/api/orders', productOrder(1));
      expect(created.status()).toBe(allowed(canCreate) ? 201 : 403);

      const cancelled = await postWithCsrf(api, '/api/orders/202/cancel', { reason: 'characterization' });
      expect(cancelled.status()).toBe(allowed(canCancel) ? 200 : 403);

      const settlement = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode: 'upi' });
      expect(settlement.status()).toBe(allowed(canSettle) ? 201 : 403);

      const preview = await postWithCsrf(api, '/api/pricing/preview', { items: [{ id: 1, qty: 1 }] });
      expect(preview.status()).toBe(200);
      expect(await read('/api/reports/dashboard')).toBe(allowed(canDashboard) ? 200 : 403);
      expect(await read('/api/reports/gst-reconciliation')).toBe(allowed(canGst) ? 200 : 403);
      expect(await read('/api/admin/export')).toBe(role === 'Administrator' ? 200 : 403);
      expect(await read('/orders/201/invoice')).toBe(200);
    });
  });
}

test('CHAR-RBAC-UNA-01: unauthenticated business and invoice routes return 401', async ({ api, harness }) => {
  expect((await api.get('/api/products')).status()).toBe(401);
  expect((await api.get('/orders/201/invoice')).status()).toBe(401);
  expect(harness.businessStore.reads).toBe(0);
});
