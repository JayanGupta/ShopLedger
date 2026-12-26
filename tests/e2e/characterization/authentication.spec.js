'use strict';

const { test, expect, ROLE_NAMES } = require('../fixtures/shopledger');

for (const role of ROLE_NAMES) {
  test.describe('CHAR-AUTH-ROLE-' + role + ': current login/session behavior', () => {
    test.use({ role });

    test('maps fake login to the role and restores it after refresh', async ({ authenticated, page, appNavigation }) => {
      expect(authenticated.role).toBe(role);
      await expect(appNavigation.roleLabel()).toHaveText(role);
      await expect(page.locator('#app-shell')).toBeVisible();
      await appNavigation.openTab('newOrder');
      const checkoutVisible = ['Cashier', 'Manager', 'Administrator'].includes(role);
      if (checkoutVisible) await expect(page.locator('#place')).toBeVisible();
      else await expect(page.locator('#place')).toBeHidden();

      await appNavigation.openTab('khata');
      const settlementVisible = ['Cashier', 'Finance', 'Manager', 'Administrator'].includes(role);
      if (settlementVisible) await expect(page.locator('#settlement-panel')).toBeVisible();
      else await expect(page.locator('#settlement-panel')).toBeHidden();

      const dashboardVisible = ['Manager', 'Administrator'].includes(role);
      if (dashboardVisible) await expect(page.locator('#kpi-strip')).toBeVisible();
      else await expect(page.locator('#kpi-strip')).toBeHidden();

      await appNavigation.openTab('audit');
      const gstVisible = ['Finance', 'Administrator'].includes(role);
      if (gstVisible) await expect(page.locator('#gst-reconciliation-panel')).toBeVisible();
      else await expect(page.locator('#gst-reconciliation-panel')).toBeHidden();
      await page.reload();
      await expect(page.locator('#app-shell')).toBeVisible();
      await expect(appNavigation.roleLabel()).toHaveText(role);
    });
  });
}

test('CHAR-AUTH-COOKIE-01: secure session cookie uses the existing __Host attributes', async ({ signInAs, page, context }) => {
  await signInAs('Cashier');
  const cookies = await context.cookies();
  const sessionCookie = cookies.find(cookie => cookie.name === '__Host-shopledger.sid');
  expect(sessionCookie).toBeTruthy();
  expect(sessionCookie.secure).toBe(true);
  expect(sessionCookie.httpOnly).toBe(true);
  expect(sessionCookie.path).toBe('/');
  expect(sessionCookie.domain).toBe('127.0.0.1');
});

test('CHAR-AUTH-OIDC-01: invalid fake authorization code leaves the browser unauthenticated', async ({ loginPage, page, api }) => {
  await loginPage.open();
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('heading', { name: 'Local fake identity provider' }).waitFor();
  const link = await page.getByRole('link', { name: 'Sign in as fake Customer' }).getAttribute('href');
  const invalidGrant = new URL(link, loginPage.baseUrl);
  invalidGrant.searchParams.set('code', 'browser-selected-invalid-code');
  const response = await page.goto(invalidGrant.toString());
  expect(response.status()).toBe(400);
  expect((await api.get('/auth/me')).status()).toBe(401);
});

test('CHAR-AUTH-OIDC-02: modified callback state is rejected', async ({ loginPage, page, api }) => {
  await loginPage.open();
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('heading', { name: 'Local fake identity provider' }).waitFor();
  const link = await page.getByRole('link', { name: 'Sign in as fake Customer' }).getAttribute('href');
  const invalidState = new URL(link, loginPage.baseUrl);
  invalidState.searchParams.set('state', 'modified-state');
  const response = await page.goto(invalidState.toString());
  expect(response.status()).toBe(400);
  expect((await api.get('/auth/me')).status()).toBe(401);
});

test('CHAR-AUTH-LOGOUT-01: logout invalidates the session and permits a later login', async ({ signInAs, loginPage, api, appNavigation }) => {
  await signInAs('Cashier');
  await appNavigation.signOut();
  expect((await api.get('/auth/me')).status()).toBe(401);
  await loginPage.signInAs('Cashier');
  expect((await api.get('/auth/me')).status()).toBe(200);
});
