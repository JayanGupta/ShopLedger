'use strict';

class LoginPage {
  constructor(page, baseUrl) {
    this.page = page;
    this.baseUrl = baseUrl;
  }

  async open() {
    await this.page.goto(this.baseUrl);
  }

  async signInAs(role) {
    await this.open();
    await this.page.getByRole('button', { name: 'Continue with Google' }).click();
    await this.page.getByRole('heading', { name: 'Local fake identity provider' }).waitFor();
    await this.page.getByRole('link', { name: 'Sign in as fake ' + role, exact: true }).click();
    await this.page.waitForURL(url => url.origin === new URL(this.baseUrl).origin && url.pathname === '/');
    await this.page.locator('#app-shell').waitFor({ state: 'visible' });
  }
}

module.exports = LoginPage;
