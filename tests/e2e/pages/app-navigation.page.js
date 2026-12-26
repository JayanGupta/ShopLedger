'use strict';

const TAB_IDS = Object.freeze({
  newOrder: '#tab-new',
  orders: '#tab-orders',
  khata: '#tab-khata',
  audit: '#tab-audit'
});

class AppNavigation {
  constructor(page) {
    this.page = page;
  }

  async openTab(name) {
    const selector = TAB_IDS[name];
    if (!selector) throw new Error('Unknown ShopLedger tab: ' + name);
    await this.page.locator(selector).click();
    const view = name === 'newOrder' ? '#view-new' : '#view-' + name;
    await this.page.locator(view).waitFor({ state: 'visible' });
  }

  roleLabel() {
    return this.page.locator('#user-role');
  }

  async signOut() {
    await this.page.getByRole('button', { name: 'Log out' }).click();
    await this.page.locator('#auth-gate').waitFor({ state: 'visible' });
  }
}

module.exports = AppNavigation;
