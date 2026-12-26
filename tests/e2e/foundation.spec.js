'use strict';

const { test, expect, ROLE_IDENTITIES, ROLE_NAMES, findIdentity } = require('./fixtures/shopledger');

test('foundation fixture lists exactly the five fixed local roles', () => {
  expect(ROLE_NAMES).toEqual(['Customer', 'Cashier', 'Finance', 'Manager', 'Administrator']);
  expect(new Set(ROLE_IDENTITIES.map(identity => identity.subject)).size).toBe(5);
});

for (const role of ROLE_NAMES) {
  test.describe('role fixture: ' + role, () => {
    test.use({ role });

    test('resolves only the harness identity mapped to that role', async ({ roleIdentity }) => {
      expect(roleIdentity).toEqual(findIdentity(role));
      expect(roleIdentity.role).toBe(role);
    });
  });
}
