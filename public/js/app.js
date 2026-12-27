import { startSession } from './session.js';
import { bindCatalog, renderCatalogTable } from './catalog.js';
import { bindCheckout } from './checkout.js';
import { bindOrders, loadOrders } from './orders.js';
import { bindKhata, loadCustomersDropdown } from './khata.js';
import { loadDashboardSummary } from './dashboard.js';
import { loadGstReconciliation, renderInventoryAuditTable } from './audit.js';
import { loadProducts } from './products.js';

function refreshLedger() {
  loadCustomersDropdown();
  loadDashboardSummary();
}

function refreshShop() {
  loadProducts(() => {
    renderCatalogTable();
    renderInventoryAuditTable();
  });
  refreshLedger();
}

function showTab(which) {
  let tabs = ['new', 'orders', 'khata', 'audit'];
  for (let i = 0; i < tabs.length; i++) {
    let t = tabs[i];
    document.getElementById('view-' + t).style.display = (t === which) ? '' : 'none';
    const link = document.getElementById('tab-' + t);
    if (t === which) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.className = (t === which) ? 'tab-link active' : 'tab-link';
  }
  if (which === 'orders') loadOrders();
  if (which === 'khata') loadCustomersDropdown();
  if (which === 'audit') {
    loadGstReconciliation();
    renderInventoryAuditTable();
  }
}

// Event bindings
document.getElementById('tab-new').onclick = function () { showTab('new'); return false; };
document.getElementById('tab-orders').onclick = function () { showTab('orders'); return false; };
document.getElementById('tab-khata').onclick = function () { showTab('khata'); return false; };
document.getElementById('tab-audit').onclick = function () { showTab('audit'); return false; };
document.getElementById('recon-alert-btn').onclick = function () { showTab('audit'); };

bindCatalog();
bindCheckout(refreshShop);
bindOrders(refreshShop);
bindKhata(refreshLedger);
startSession(refreshShop);

window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});

const total = document.getElementById('preview-total');
new MutationObserver(() => {
  document.getElementById('jump-total').textContent = total.textContent;
}).observe(total, { childList: true });

const overview = document.getElementById('overview-toggle');
overview.addEventListener('click', () => {
  overview.setAttribute('aria-expanded', String(overview.getAttribute('aria-expanded') !== 'true'));
});
