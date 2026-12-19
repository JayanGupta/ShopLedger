// Produce a self-contained Vercel demo from the same modules used by Express.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
// Entirely fictional catalog. Never read a database in this build.
const seed = {
  products: [
    ['Cloud Rice', '1006', 525, 'Staples & Grains'],
    ['Orchard Oil', '1512', 245, 'Oils & Spices'],
    ['Meadow Butter', '0405', 175, 'Dairy & Ghee'],
    ['Sunrise Coffee', '0901', 325, 'Beverages & Packaged'],
    ['River Lentils', '0713', 105, 'Staples & Grains'],
    ['Ember Spice', '0904', 95, 'Oils & Spices']
  ].map(([name, hsn, price, category], index) => ({
    name, hsn, price, category, id: index + 1, sku: 'DEMO-0' + (index + 1),
    unit: 'pack', stock: index === 5 ? 1 : 50, reserved: 0, reorderLevel: 5
  })),
  customers: [{ id: 1, name: 'Practice account', type: 'Retail', phone: '',
    creditLimit: 10000, openingBalance: 0, totalBilled: 0, totalSettled: 0, balance: 0 }],
  orders: [], settlements: [], auditLog: [], nextOrderId: 1, nextSettlementId: 1
};
const { tax, inventory, coupons } = require('../config');
const config = { tax, inventory, coupons };
config.shop = { name: 'ShopLedger Demo', address: 'Sample store', phone: '-', gstin: 'DEMO', stateCode: 'Maharashtra' };
let bundle = '(() => {\nconst seed = ' + JSON.stringify(seed) + ';\nconst config = ' + JSON.stringify(config) + ';\n';
bundle += read('demo/browser.js');
for (const name of ['dates', 'ledger', 'inventory', 'coupons', 'tax', 'pricing', 'cart', 'orders', 'invoice', 'reports']) {
  bundle += '\nregister("lib/' + name + '", function(require, module, exports) {\n' + read('lib/' + name + '.js').replace('Subject to Pune Jurisdiction', 'Practice invoice only') + '\n});';
}
for (const name of ['products', 'customers', 'orders', 'reports']) {
  const source = read('routes/' + name + '.js').split("router.get('/admin/export'")[0];
  bundle += '\nregister("routes/' + name + '", function(require, module, exports) {\n' + source + '\n});';
}
bundle += '\n})();';
const app = read('public/js/app.js').replace('await fetch(url,', 'await window.demoRequest(url,')
  .replaceAll('href="/orders/', 'href="/?invoice=').replaceAll('/invoice" target=', '" target=');
const html = read('public/index.html').replace('css/style.css', '/style.css')
  .replace(/Corner Shop Kirana.*?<\/div>/, 'Practice store · Sample data</div>')
  .replace(/<span class="meta-chip" id="shop-gstin">.*?<\/span>/, '<button class="alert-chip" id="reset-demo">Reset demo</button>')
  .replace('<body>', '<body><div class="demo-note">Practice store · Sample data only · Saved in this browser</div>')
  .replace('<script src="js/app.js"></script>', '<script src="/demo.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'style.css'), read('public/css/style.css'));
fs.writeFileSync(path.join(out, 'demo.js'), bundle + '\nif (!window.invoiceView) {\n' + app + '\n}');
