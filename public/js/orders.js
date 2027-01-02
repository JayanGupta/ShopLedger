import { get, post } from './http.js';
import { element, span, strong, cell, right, row, invoice, emptyRow, fmtMoney, renderRows } from './dom.js';
import { canCancel } from './session.js';

let pages = [''];
let nextOrders = null;
let requestNumber = 0;
let lastFilter = '';

export function loadOrders(continuing) {
  let version = ++requestNumber;
  let search = document.getElementById('orders-search').value || '';
  let status = document.getElementById('orders-status').value || 'all';
  let from = document.getElementById('orders-from').value || '';
  let to = document.getElementById('orders-to').value || '';

  let qs = '?status=' + encodeURIComponent(status) +
    '&search=' + encodeURIComponent(search) +
    '&from=' + encodeURIComponent(from) +
    '&to=' + encodeURIComponent(to);

  if (!continuing || lastFilter !== qs) pages = [''];
  lastFilter = qs;
  let back = document.getElementById('previous-orders');
  let forward = document.getElementById('next-orders');
  back.disabled = forward.disabled = true;
  const retry = document.getElementById('retry-orders');
  retry.hidden = true;
  retry.onclick = () => loadOrders(true);
  get('/api/orders' + qs + '&limit=25&cursor=' + pages[pages.length - 1], function (page, code) {
    if (version !== requestNumber) return;
    if (!Array.isArray(page?.items)) {
      const message = code === 400 ? 'Check the date range and apply the filters again.'
        : code === 0 ? 'Connection lost or timed out. Check your network.'
        : code === 403 ? 'You do not have access to the order register.'
        : code >= 500 ? 'The server could not load orders. Try again shortly.'
        : 'Could not load orders. Please retry.';
      document.getElementById('order-page').textContent = message;
      retry.hidden = code === 400 || code === 403;
      back.disabled = pages.length === 1;
      document.querySelector('#orders tbody').replaceChildren();
      return;
    }
    let data = page.items;
    nextOrders = page.next;
    back.disabled = pages.length === 1;
    forward.disabled = !nextOrders;
    document.getElementById('order-page').textContent = 'Page ' + pages.length;
    const rows = data.map(orderRow);
    if (!rows.length) rows.push(emptyRow(12, 'No orders match the selected criteria.'));
    renderRows('#orders tbody', rows);
  });
}

function orderRow(o) {
  const status = o.status || 'completed';
  const items = cell((o.items || []).map(it => it.name + ' (' + it.qty + ')').join(', '));
  items.style.cssText = 'max-width:260px;font-size:12px;color:#475569';
  const discount = right(o.discount ? '-' + fmtMoney(o.discount) : '₹0.00');
  discount.style.color = '#15803d';
  const controls = element('div','order-controls',invoice(o.id, 'Invoice'));
  const actions = right(controls);
  if (canCancel && status !== 'cancelled') {
    const cancel = element('button', 'btn btn-danger-outline', 'Cancel');
    cancel.type = 'button';
    cancel.dataset.actionId = o.id;
    if (status === 'pending') {
      const complete = element('button','btn btn-primary','Complete');
      complete.type = 'button';
      complete.dataset.completeId = o.id;
      controls.append(complete);
    }
    controls.append(cancel);
  }
  return row(cell(strong('#' + o.id)), cell(o.date), cell(strong(o.customer || 'Walk-in')), items,
    cell(span('sku-code', (o.paymentMode || 'cash').toUpperCase())),
    cell(o.coupon ? span('gst-badge', o.coupon) : '-'), right(fmtMoney(o.subtotal)), discount,
    right(fmtMoney(o.tax)), right(strong(fmtMoney(o.total))), cell(span('status-pill ' + status, status)), actions);
}

export function bindOrders(refreshShop) {
  document.getElementById('next-orders').onclick = function () {
    if (nextOrders) { pages.push(nextOrders); loadOrders(true); }
  };
  document.getElementById('previous-orders').onclick = function () {
    if (pages.length > 1) { pages.pop(); loadOrders(true); }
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

  function cancelOrder (orderId) {
    let msgEl = document.getElementById('orders-action-msg');
    post('/api/orders/' + orderId + '/cancel', { reason: 'Cancelled from Order Register' }, function (status, res) {
      if (status === 200) {
        msgEl.className = 'ok';
        msgEl.textContent = 'Order #' + orderId + ' has been marked as cancelled and inventory release was triggered.';
        loadOrders();
        refreshShop();
      } else {
        msgEl.className = 'err';
        msgEl.textContent = (res && res.error) ? res.error : 'Failed to cancel order';
      }
    });
  };

  document.getElementById('orders').onclick = function (event) {
    const button = event.target;
    if (button.dataset.completeId) {
      const id = button.dataset.completeId;
      button.disabled = true;
      return post('/api/orders/'+id+'/complete',{},(status,result)=>{
        button.disabled = false;
        const msg = document.getElementById('orders-action-msg');
        msg.className = status === 200 ? 'ok' : 'err';
        msg.textContent = status === 200 ? 'Order #'+id+' completed.' : result.error;
        if (status === 200) { loadOrders(); refreshShop(); }
      });
    }
    let id = event.target.dataset.actionId;
    if (id) cancelOrder(Number(id));
  };
}
