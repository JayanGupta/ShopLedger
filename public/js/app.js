var allProducts = [];
var cartQuantities = {}; // productId -> qty
var activeCategory = 'all';
var customersList = [];

var previewVersion = 0;

function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

async function request(url, data) {
  try {
    var response = await fetch(url, data === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.json() };
  } catch {
    return { status: 0, body: { error: 'Request failed. Check the register before retrying.' } };
  }
}

async function get(url, cb) {
  var result = await request(url);
  if (result.status !== 200) {
    document.getElementById('recon-alert-text').textContent = 'Could not load data. Refresh to retry.';
    return;
  }
  cb(result.body, result.status);
}

async function post(url, data, cb, button) {
  if (button) button.disabled = true;
  try {
    var result = await request(url, data);
    cb(result.status, result.body);
  } finally {
    if (button) button.disabled = button.id === 'place' && !getSelectedCartItems().length;
  }
}

function fmtMoney(n) {
  var val = Number(n || 0);
  return '₹' + val.toFixed(2);
}

function loadDashboardSummary() {
  get('/api/reports/dashboard', function (data) {
    if (!data || !data.summary) return;
    var s = data.summary;

    document.getElementById('kpi-revenue').textContent = fmtMoney(s.grossRevenue);
    document.getElementById('kpi-tax').textContent =
      'GST Collected: ' + fmtMoney(s.totalTaxCollected) + ' · Discounts: ' + fmtMoney(s.totalDiscountGiven);

    document.getElementById('kpi-orders').textContent = s.totalOrders;
    document.getElementById('kpi-orders-sub').textContent =
      s.activeOrdersCount + ' active · ' + s.pendingCount + ' pending · ' + s.cancelledCount + ' cancelled';

    document.getElementById('kpi-khata').textContent = fmtMoney(s.totalKhataReceivable);

    var inv = s.inventory || {};
    document.getElementById('kpi-stock').textContent = (inv.totalSkus || 0) + ' SKUs';
    document.getElementById('kpi-stock-sub').textContent =
      (inv.outOfStockCount || 0) + ' out of stock · ' + (inv.lowStockCount || 0) + ' low stock';

    document.getElementById('badge-orders').textContent = s.totalOrders;

    var alertBtn = document.getElementById('recon-alert-btn');
    var alertText = document.getElementById('recon-alert-text');
    var badgeAudit = document.getElementById('badge-audit');

    if (s.reconciliationMismatchCount > 0) {
      alertBtn.className = 'alert-chip';
      alertText.textContent = s.reconciliationMismatchCount + ' Invoice GST Mismatches (Δ ' + fmtMoney(s.reconciliationTotalDelta) + ')';
      badgeAudit.className = 'tab-badge warn';
      badgeAudit.textContent = s.reconciliationMismatchCount;
    } else {
      alertBtn.className = 'alert-chip ok';
      alertText.textContent = 'Invoices & Ledger Balanced';
      badgeAudit.className = 'tab-badge ok';
      badgeAudit.textContent = 'OK';
    }
  });
}

const el = id => document.getElementById(id);
const paths = {
  search: 'M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
  theme: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  layout: 'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
  new: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  orders: 'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h4',
  khata: 'M4 4h16v16H4a2 2 0 0 1 0-4h16M2 18V6a2 2 0 0 1 2-2M7 8h8',
  audit: 'M3 20h18M6 16v-5M12 16V4M18 16V8',
  basket: 'M2 10h20l-3 10H5zM7 10l4-7m6 7-4-7M9 14v2m6-2v2'
};
function icon(name) {
  return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function artwork(p) {
  const [bg, base, ink, label, shape] = ({
    '1006':['#dceaf6','#fffdf0','#28508a','RICE','bag'],
    '1512':['#fbebbf','#eda81d','#245238','OIL','bottle'],
    '0405':['#ffe2ce','#ffcb51','#ab402d','BUTTER','box'],
    '0901':['#e8dcf5','#48312d','#f9d3ac','COFFEE','bag'],
    '0713':['#dcebd4','#277056','#fff2bc','LENTILS','bag'],
    '0904':['#f9d7cd','#cc4735','#ffedbd','SPICE','jar']
  })[p.hsn] || ['#ece6ce','#fff7d4','#455438','PANTRY','bag'];
  const shapePath = {
    bag:'M72 13H148L146 24Q153 76 150 110L154 122H66L70 110Q67 76 74 24Z',
    box:'M43 45L158 34L180 47V98L62 111L43 97Z',
    bottle:'M95 22H125V33Q125 40 138 48V117Q138 124 130 124H90Q82 124 82 117V48Q95 40 95 33Z',
    jar:'M81 39H139Q146 45 146 53V114Q146 123 136 123H84Q74 123 74 114V53Q74 45 81 39Z'
  }[shape];
  const trim = {
    bag:'<path d="M73 19h74M69 116h82" stroke="'+ink+'" stroke-dasharray="2 1"/><path d="M74 24L87 40L70 103Z" fill="#0001"/>',
    box:'<path d="M43 45l19 13v53L43 97" fill="#0002"/><path d="M43 45l19 13 118-11-22-13" fill="#fff6"/>',
    bottle:'<rect x="94" y="12" width="32" height="15" rx="3" fill="'+ink+'"/><path d="M86 54h48v52H86" fill="#fff3cc"/><path d="M91 45v69" stroke="#fff7" stroke-width="4"/>',
    jar:'<rect x="76" y="25" width="68" height="18" rx="5" fill="#492c25"/><path d="M78 33H142" stroke="#fff4" stroke-width="10" stroke-dasharray="1 3"/><path d="M77 55h66v53H77" fill="#0001"/>'
  }[shape];
  return `<div class="art" style="background:${bg}"><svg viewBox="0 0 220 140" aria-hidden="true">
    <ellipse cx="114" cy="123" rx="54" ry="6" fill="#38220c18"/>
    <g transform="rotate(${shape==='box'?0:-7} 110 70)">
    <path d="${shapePath}" fill="${base}" stroke="#38220c22"/>
    ${trim}
    <g transform="translate(${shape==='box'?'120 81) rotate(-5':'110 '+(shape==='bag'?66:80)})" fill="${ink}" text-anchor="middle">
    <path d="M0 -10q-14 0-14-10 12 0 14 10m1 0q2-14 13-14 0 11-13 14"/>
    <text y="6" font-size="${shape==='box'?19:label.length>5?13:16}" font-family="Georgia" font-weight="bold">${label}</text>
    <path d="M-17 12h34" stroke="${ink}" stroke-width=".8"/>
    <text y="20" font-size="5" letter-spacing="1.4">MARKET</text></g></g></svg></div>`;
}

function controls(p) {
  const qty = cartQuantities[p.id] || 0;
  const name = escapeHtml(p.name);
  return `<div class="step" data-id="${p.id}">
    ${qty ? `<button aria-label="Remove one ${name}" onclick="stepQty(${p.id},-1)">−</button><input aria-label="Quantity of ${name}" type="number" min="0" max="${p.sellable}" value="${qty}" onchange="onQtyInput(${p.id},this.value)">` : ''}
    <button aria-label="Add ${name}" onclick="stepQty(${p.id},1)" ${qty>=p.sellable?'disabled':''}>+</button></div>`;
}

function renderCatalogTable() {
  const search = el('pos-search').value.trim().toLowerCase();
  const shown = allProducts.filter(p => (activeCategory==='all'||p.category===activeCategory) &&
    [p.name,p.sku,p.hsn].some(v=>String(v).toLowerCase().includes(search)));
  el('products').innerHTML = shown.map((p,i)=>`<article class="product" style="--i:${i}">
    ${artwork(p)}<span class="stock ${p.sellable<=2?'low':''}">${p.sellable ? p.sellable+' left':'Sold out'}</span>
    <div class="info"><h3>${escapeHtml(p.name)}</h3><small>${escapeHtml(p.unit)} · ${p.gstPercent}% GST</small></div>
    <div class="buy"><b>₹${p.price}</b>${controls(p)}</div></article>`).join('') ||
    '<p class="empty">No matching products. Try another category or search.</p>';
}

window.stepQty = (id, delta) => {
  const art = document.querySelector('#products [data-id="'+id+'"]')?.closest('article').querySelector('.art svg');
  onQtyInput(id, (cartQuantities[id] || 0) + delta);
  if (!art || delta < 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = art.getBoundingClientRect();
  const to = (el('jump-cart').offsetWidth ? el('jump-cart') : el('cart-count')).getBoundingClientRect();
  if (to.top > innerHeight || from.bottom < 0 || from.top > innerHeight) return;
  const floating = art.cloneNode(true);
  floating.style.cssText = 'position:fixed;pointer-events:none;width:80px;height:60px;z-index:20;';
  floating.style.left = from.left + from.width / 2 - 40 + 'px';
  floating.style.top = from.top + from.height / 2 - 30 + 'px';
  document.body.append(floating);
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  floating.animate([
    { transform: 'scale(1.25)' },
    { transform: 'translate(' + x/2 + 'px,' + (y/2-65) + 'px) rotate(12deg)' },
    { transform: 'translate(' + x + 'px,' + y + 'px) scale(.25)', opacity: 0 }
  ], { duration: 480, easing: 'ease-in-out' }).finished.then(() => floating.remove());
};
window.onQtyInput = (id, value) => {
  const p = allProducts.find(p=>p.id===id);
  cartQuantities[id] = Math.min(p.sellable,Math.max(0,Math.trunc(Number(value)||0)));
  document.querySelectorAll('#products [data-id="'+id+'"]').forEach(node=>node.outerHTML=controls(p));
  el('msg').textContent='';
  updateCartPreview();
};

function getSelectedCartItems() {
  var items = [];
  for (var i = 0; i < allProducts.length; i++) {
    var p = allProducts[i];
    var q = parseInt(cartQuantities[p.id] || 0, 10);
    if (q > 0) {
      items.push({
        id: p.id,
        name: p.name,
        price: p.price,
        qty: q
      });
    }
  }
  return items;
}

function updateCartPreview() {
  var version = ++previewVersion;
  var items = getSelectedCartItems();
  var countEl = document.getElementById('cart-count');
  var listEl = document.getElementById('cart-items-list');
  var feedbackEl = document.getElementById('coupon-feedback');
  var couponCode = document.getElementById('coupon').value;

  var totalUnits = 0;
  for (var i = 0; i < items.length; i++) {
    totalUnits += items[i].qty;
  }
  countEl.textContent = totalUnits;
  el('jump-cart').hidden = !totalUnits;
  el('jump-cart').textContent = 'View bill · ' + totalUnits + ' items';
  el('place').disabled = !totalUnits;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) countEl.animate([{transform:'scale(1.3)'},{transform:'scale(1)'}],{duration:270});

  if (!items.length) {
    listEl.className = 'cart-items-empty';
    listEl.innerHTML = icon('basket')+'<strong>Your bill is empty</strong><span>Add a product to start a sale</span>';
    document.getElementById('preview-subtotal').textContent = '₹0.00';
    document.getElementById('preview-discount').textContent = '-₹0.00';
    document.getElementById('preview-tax').textContent = '₹0.00';
    document.getElementById('preview-total').textContent = '₹0.00';
    feedbackEl.textContent = '';
    return;
  }

  var miniHtml = '';
  for (var j = 0; j < items.length; j++) {
    var it = items[j];
    miniHtml += '<div class="cart-mini-item">' +
      '<span>' + escapeHtml(it.name) + '</span>' + controls(allProducts.find(p=>p.id===it.id)) +
      '<strong>' + fmtMoney(it.price * it.qty) + '</strong>' +
      '</div>';
  }
  listEl.className = '';
  listEl.innerHTML = miniHtml;

  post('/api/pricing/preview', { items: items, coupon: couponCode }, function (status, res) {
    if (version !== previewVersion) return;
    if (!res || !res.totals) {
      feedbackEl.textContent = res?.error || 'Preview unavailable';
      return;
    }
    var t = res.totals;
    el('jump-cart').textContent = 'View bill · ' + totalUnits + ' · ' + fmtMoney(t.total);
    document.getElementById('preview-subtotal').textContent = fmtMoney(t.subtotal);
    document.getElementById('preview-discount').textContent = '-' + fmtMoney(t.discount);
    document.getElementById('preview-tax').textContent = fmtMoney(t.tax);
    document.getElementById('preview-total').textContent = fmtMoney(t.total);

    if (couponCode && res.couponStatus) {
      if (res.couponStatus.valid) {
        feedbackEl.className = 'field-hint ok';
        feedbackEl.textContent = 'Promo applied: saved ' + fmtMoney(t.discount);
      } else {
        feedbackEl.className = 'field-hint err';
        feedbackEl.textContent = res.couponStatus.error;
      }
    } else {
      feedbackEl.textContent = '';
    }
  });
}

function loadProducts() {
  get('/api/products', function (data) {
    if (!data) return;
    allProducts = data;
    renderCatalogTable();
    renderInventoryAuditTable();
  });
}

function loadCustomersDropdown() {
  get('/api/customers', function (data) {
    if (!data || !data.customers) return;
    customersList = data.customers;

    var posSelect = document.getElementById('customer-select');
    var settleSelect = document.getElementById('settle-customer');

    var posOpts = '<option value="">Walk-in customer</option>';
    var settleOpts = '';

    for (var i = 0; i < customersList.length; i++) {
      var c = customersList[i];
      posOpts += '<option value="' + c.id + '">' + escapeHtml(c.name) + ' (' + escapeHtml(c.type) + ' · Due: ' + fmtMoney(c.balance) + ')</option>';
      settleOpts += '<option value="' + c.id + '">' + escapeHtml(c.name) + ' (Due: ' + fmtMoney(c.balance) + ')</option>';
    }

    var previous = posSelect.value;
    posSelect.innerHTML = posOpts;
    posSelect.value = previous;
    posSelect.onchange();
    settleSelect.innerHTML = settleOpts;

    renderKhataTable(data.customers, data.settlements || []);
  });
}

function loadOrders() {
  var search = document.getElementById('orders-search').value || '';
  var status = document.getElementById('orders-status').value || 'all';
  var from = document.getElementById('orders-from').value || '';
  var to = document.getElementById('orders-to').value || '';

  var qs = '?status=' + encodeURIComponent(status) +
    '&search=' + encodeURIComponent(search) +
    '&from=' + encodeURIComponent(from) +
    '&to=' + encodeURIComponent(to);

  get('/api/orders' + qs, function (data) {
    if (!data) return;
    var html = '';
    for (var i = 0; i < data.length; i++) {
      var o = data[i];
      var itemSummary = (o.items || []).map(function (it) {
        return escapeHtml(it.name) + ' (' + it.qty + ')';
      }).join(', ');

      var st = o.status || 'completed';
      var cancelBtn = st !== 'cancelled'
        ? ' <button type="button" class="btn btn-danger-outline" onclick="cancelOrder(' + o.id + ')">Cancel</button>'
        : '';

      html += '<tr>' +
        '<td><strong>#' + o.id + '</strong></td>' +
        '<td>' + escapeHtml(o.date) + '</td>' +
        '<td><strong>' + escapeHtml(o.customer || 'Walk-in') + '</strong></td>' +
        '<td style="max-width:260px;font-size:12px;color:#475569">' + itemSummary + '</td>' +
        '<td><span class="sku-code">' + escapeHtml((o.paymentMode || 'cash').toUpperCase()) + '</span></td>' +
        '<td>' + (o.coupon ? '<span class="gst-badge">' + escapeHtml(o.coupon) + '</span>' : '<span style="color:#94a3b8">-</span>') + '</td>' +
        '<td class="r">' + fmtMoney(o.subtotal) + '</td>' +
        '<td class="r" style="color:#15803d">' + (o.discount ? '-' + fmtMoney(o.discount) : '₹0.00') + '</td>' +
        '<td class="r">' + fmtMoney(o.tax) + '</td>' +
        '<td class="r"><strong>' + fmtMoney(o.total) + '</strong></td>' +
        '<td><span class="status-pill ' + escapeHtml(st) + '">' + escapeHtml(st) + '</span></td>' +
        '<td class="r" style="white-space:nowrap">' +
        '<a class="btn-link" href="/orders/' + o.id + '/invoice" target="_blank">Invoice &nearr;</a>' +
        cancelBtn +
        '</td>' +
        '</tr>';
    }

    if (!html) {
      html = '<tr><td colspan="12" class="c" style="padding:24px;color:#64748b">No orders match the selected criteria.</td></tr>';
    }

    document.querySelector('#orders tbody').innerHTML = html;
  });
}

window.cancelOrder = function (orderId) {
  var msgEl = document.getElementById('orders-action-msg');
  post('/api/orders/' + orderId + '/cancel', { reason: 'Cancelled from Order Register' }, function (status, res) {
    if (status === 200) {
      msgEl.className = 'ok';
      msgEl.textContent = 'Order #' + orderId + ' has been marked as cancelled and inventory release was triggered.';
      loadOrders();
      loadProducts();
      loadCustomersDropdown();
      loadDashboardSummary();
    } else {
      msgEl.className = 'err';
      msgEl.textContent = (res && res.error) ? res.error : 'Failed to cancel order';
    }
  });
};

function renderKhataTable(customers, settlements) {
  var html = '';
  for (var i = 0; i < customers.length; i++) {
    var c = customers[i];
    var balColor = c.balance > 0 ? '#b91c1c' : '#15803d';
    html += '<tr>' +
      '<td><strong>' + escapeHtml(c.name) + '</strong><div class="prod-cat">' + escapeHtml(c.phone) + '</div></td>' +
      '<td><span class="sku-code">' + escapeHtml(c.type) + '</span>' +
      (c.gstin ? '<div class="prod-cat">' + c.gstin + '</div>' : '') + '</td>' +
      '<td class="r">' + fmtMoney(c.creditLimit) + '</td>' +
      '<td class="r">' + fmtMoney(c.openingBalance) + '</td>' +
      '<td class="r">' + fmtMoney(c.totalBilled) + '</td>' +
      '<td class="r">' + String(c.totalSettled) + '</td>' +
      '<td class="r"><strong style="color:' + balColor + '">' + fmtMoney(c.balance) + '</strong></td>' +
      '<td class="r"><button type="button" class="btn btn-ghost btn-sm" onclick="prefillSettlement(' + c.id + ')">Settle</button></td>' +
      '</tr>';
  }
  document.querySelector('#customers-table tbody').innerHTML = html;

  var feedHtml = '';
  for (var j = 0; j < settlements.length; j++) {
    var s = settlements[j];
    feedHtml += '<div class="settlement-card">' +
      '<div class="settlement-card-top"><span>' + escapeHtml(s.customerName) + '</span><span style="color:#15803d">+' + fmtMoney(s.amount) + '</span></div>' +
      '<div class="settlement-card-sub">' + escapeHtml(s.date) + ' · ' + escapeHtml(String(s.mode).toUpperCase()) + ' · ' + escapeHtml(s.note || '') + '</div>' +
      '</div>';
  }
  document.getElementById('settlements-list').innerHTML = feedHtml || '<div class="prod-cat">No settlements logged yet.</div>';
}

window.prefillSettlement = function (customerId) {
  document.getElementById('settle-customer').value = String(customerId);
  document.getElementById('settle-amount').focus();
};

function renderInventoryAuditTable() {
  var html = '';
  for (var i = 0; i < allProducts.length; i++) {
    var p = allProducts[i];
    var sellable = p.sellable != null ? p.sellable : p.stock;
    var health = '<span class="stock-pill in">Healthy</span>';
    if (sellable === 0) {
      health = '<span class="stock-pill out">Depleted</span>';
    } else if (sellable <= 2) {
      health = '<span class="stock-pill low">Critical (1-2 Left)</span>';
    } else if (sellable <= p.reorderLevel) {
      health = '<span class="stock-pill low">Below Reorder (' + p.reorderLevel + ')</span>';
    }

    html += '<tr>' +
      '<td><span class="sku-code">' + escapeHtml(p.sku) + '</span></td>' +
      '<td><strong>' + escapeHtml(p.name) + '</strong></td>' +
      '<td>' + escapeHtml(p.category) + '</td>' +
      '<td><span class="hsn-badge">' + escapeHtml(p.hsn) + '</span></td>' +
      '<td class="r">' + p.gstPercent + '%</td>' +
      '<td class="r">' + fmtMoney(p.price) + '</td>' +
      '<td class="r">' + p.stock + '</td>' +
      '<td class="r">' + (p.reserved || 0) + '</td>' +
      '<td class="r"><strong>' + sellable + '</strong></td>' +
      '<td>' + health + '</td>' +
      '</tr>';
  }
  document.querySelector('#inventory-audit-table tbody').innerHTML = html;
}

function loadGstReconciliation() {
  get('/api/reports/gst-reconciliation', function (data) {
    if (!data || !data.rows) return;
    var pill = document.getElementById('recon-summary-pill');
    if (data.mismatchCount > 0) {
      pill.className = 'status-pill cancelled';
      pill.textContent = data.mismatchCount + ' of ' + data.totalChecked + ' Orders Mismatched (Δ ' + fmtMoney(data.totalDelta) + ')';
    } else {
      pill.className = 'status-pill completed';
      pill.textContent = 'All ' + data.totalChecked + ' Active Invoices Balanced';
    }

    var html = '';
    for (var i = 0; i < data.rows.length; i++) {
      var r = data.rows[i];
      var badge = r.matched
        ? '<span class="status-pill completed">Matched</span>'
        : '<span class="status-pill cancelled">Mismatch</span>';

      var deltaStr = (r.delta > 0 ? '+' : '') + fmtMoney(r.delta);
      var deltaStyle = r.matched ? 'color:#15803d' : 'color:#b91c1c;font-weight:700';

      html += '<tr>' +
        '<td><a class="btn-link" href="/orders/' + r.orderId + '/invoice" target="_blank">#' + r.orderId + ' &nearr;</a></td>' +
        '<td>' + escapeHtml(r.date) + '</td>' +
        '<td>' + escapeHtml(r.customer) + '</td>' +
        '<td>' + (r.coupon ? '<span class="gst-badge">' + escapeHtml(r.coupon) + '</span>' : '-') + '</td>' +
        '<td class="r">' + fmtMoney(r.ledgerSubtotal) + '</td>' +
        '<td class="r">-' + fmtMoney(r.ledgerDiscount) + '</td>' +
        '<td class="r">' + fmtMoney(r.ledgerTax) + '</td>' +
        '<td class="r"><strong>' + fmtMoney(r.ledgerTotal) + '</strong></td>' +
        '<td class="r">-' + fmtMoney(r.invoiceDiscount) + '</td>' +
        '<td class="r">' + fmtMoney(r.invoiceTax) + '</td>' +
        '<td class="r"><strong>' + fmtMoney(r.invoiceTotal) + '</strong></td>' +
        '<td class="r" style="' + deltaStyle + '">' + deltaStr + '</td>' +
        '<td>' + badge + '</td>' +
        '</tr>';
    }
    document.querySelector('#recon-table tbody').innerHTML = html;
  });
}

function showTab(which) {
  var tabs = ['new', 'orders', 'khata', 'audit'];
  for (var i = 0; i < tabs.length; i++) {
    var t = tabs[i];
    document.getElementById('view-' + t).style.display = (t === which) ? '' : 'none';
    document.getElementById('tab-' + t).className = (t === which) ? 'tab-link active' : 'tab-link';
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

document.getElementById('pos-search').oninput = function () {
  renderCatalogTable();
};

var catButtons = document.querySelectorAll('#pos-categories .cat-pill');
for (var cIdx = 0; cIdx < catButtons.length; cIdx++) {
  catButtons[cIdx].onclick = function () {
    activeCategory = this.getAttribute('data-cat');
    for (var j = 0; j < catButtons.length; j++) {
      catButtons[j].className = 'cat-pill';
    }
    this.className = 'cat-pill active';
    renderCatalogTable();
  };
}

var promoChips = document.querySelectorAll('#promo-chips .promo-chip');
for (var pIdx = 0; pIdx < promoChips.length; pIdx++) {
  promoChips[pIdx].onclick = function () {
    document.getElementById('coupon').value = this.getAttribute('data-code');
    updateCartPreview();
  };
}

document.getElementById('coupon').oninput = function () {
  updateCartPreview();
};

document.getElementById('customer-select').onchange = function () {
  var val = this.value;
  var walkinGroup = document.getElementById('walkin-name-group');
  if (val) {
    walkinGroup.style.display = 'none';
  } else {
    walkinGroup.style.display = '';
  }
};

document.getElementById('clear-cart').onclick = function () {
  cartQuantities = {};
  document.getElementById('coupon').value = '';
  document.getElementById('customer').value = '';
  document.getElementById('customer-select').value = '';
  document.getElementById('walkin-name-group').style.display = '';
  document.getElementById('msg').className = '';
  document.getElementById('msg').innerHTML = '';
  renderCatalogTable();
  updateCartPreview();
};

document.getElementById('place').onclick = function () {
  var items = getSelectedCartItems();
  var msg = document.getElementById('msg');
  if (!items.length) {
    msg.className = 'err';
    msg.innerHTML = 'Pick at least one item from the catalog';
    return;
  }

  var selectedCustId = document.getElementById('customer-select').value;
  var payload = {
    items: items,
    customerId: selectedCustId ? Number(selectedCustId) : null,
    customer: document.getElementById('customer').value,
    paymentMode: document.getElementById('payment-mode').value,
    status: document.getElementById('order-status').value,
    coupon: document.getElementById('coupon').value
  };

  post('/api/orders', payload, function (status, res) {
    if (status === 201) {
      cartQuantities = {};
      el('coupon').value = '';
      el('customer').value = '';
      el('customer-select').value = '';
      el('customer-select').onchange();
      el('payment-mode').value = 'cash';
      el('order-status').value = 'completed';
      msg.className = 'ok';
      msg.innerHTML = '<strong>Order #' + res.id + ' placed</strong> · ' + fmtMoney(res.total) +
        ' &middot; <a href="/orders/' + res.id + '/invoice" target="_blank">Open GST Invoice &nearr;</a>';
      msg.scrollIntoView({ block: 'nearest' });
      loadProducts();
      updateCartPreview();
      loadDashboardSummary();
      loadCustomersDropdown();
    } else {
      msg.className = 'err';
      msg.textContent = (res && res.error) ? res.error : 'Order failed';
    }
  }, this);
};

document.getElementById('btn-filter-orders').onclick = function () {
  loadOrders();
};

document.getElementById('btn-reset-orders').onclick = function () {
  document.getElementById('orders-search').value = '';
  document.getElementById('orders-status').value = 'all';
  document.getElementById('orders-from').value = '';
  document.getElementById('orders-to').value = '';
  loadOrders();
};

document.getElementById('btn-record-settlement').onclick = function () {
  var custId = document.getElementById('settle-customer').value;
  var amount = document.getElementById('settle-amount').value; // string from input
  var mode = document.getElementById('settle-mode').value;
  var note = document.getElementById('settle-note').value;
  var khataMsg = document.getElementById('khata-msg');

  post('/api/customers/' + custId + '/settle', {
    amount: amount,
    mode: mode,
    note: note
  }, function (status, res) {
    if (status === 201) {
      khataMsg.className = 'ok';
      khataMsg.textContent = 'Recorded settlement for ' + res.customer.name + '. Updated balance: ' + fmtMoney(res.customer.balance);
      document.getElementById('settle-amount').value = '';
      document.getElementById('settle-note').value = '';
      loadCustomersDropdown();
      loadDashboardSummary();
    } else {
      khataMsg.className = 'err';
      khataMsg.textContent = (res && res.error) ? res.error : 'Failed to record settlement';
    }
  }, this);
};

el('day').textContent = new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
for (const tab of ['new','orders','khata','audit']) el('tab-'+tab).insertAdjacentHTML('afterbegin',icon(tab));
el('theme').innerHTML = icon('theme');
el('layout').innerHTML = icon('layout');
el('pos-search').parentNode.insertAdjacentHTML('afterbegin',icon('search'));
document.body.classList.toggle('night', localStorage.getItem('shop-theme')==='night');
el('theme').onclick = () => localStorage.setItem('shop-theme', document.body.classList.toggle('night')?'night':'day');
el('layout').onclick = () => {
  const rows = el('products').classList.toggle('rows');
  el('layout').innerHTML = icon(rows?'new':'layout');
  el('layout').setAttribute('aria-label', rows?'Show grid':'Show list');
};
new IntersectionObserver(([entry]) => entry.target.classList.toggle('in-view',entry.isIntersecting),
  {threshold:0.25}).observe(document.querySelector('.pos-drawer'));
el('jump-cart').onclick = () => document.querySelector('.pos-drawer').scrollIntoView({block:'start'});
document.addEventListener('keydown', event => {
  if (/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
  if (event.key === '/') {
    event.preventDefault();
    showTab('new');
    el('pos-search').focus();
  }
});
updateCartPreview();
// Initial boot
loadProducts();
loadCustomersDropdown();
loadDashboardSummary();
loadGstReconciliation();
