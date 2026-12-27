import { cart } from './cart.js';
import { products } from './products.js';
import { post } from './http.js';
import { element, span, strong, fmtMoney } from './dom.js';

let previewVersion = 0;

export function updateCartPreview() {
  let version = ++previewVersion;
  let items = cart.items(products);
  let countEl = document.getElementById('cart-count');
  let listEl = document.getElementById('cart-items-list');
  let feedbackEl = document.getElementById('coupon-feedback');
  let couponCode = document.getElementById('coupon').value;

  let totalUnits = 0;
  for (let i = 0; i < items.length; i++) {
    totalUnits += items[i].qty;
  }
  countEl.textContent = items.length + ' SKUs, ' + totalUnits + ' units';

  if (!items.length) {
    listEl.className = 'cart-items-empty';
    listEl.textContent = 'No items selected yet. Adjust quantities in the catalog table.';
    document.getElementById('preview-subtotal').textContent = '₹0.00';
    document.getElementById('preview-discount').textContent = '-₹0.00';
    document.getElementById('preview-tax').textContent = '₹0.00';
    document.getElementById('preview-total').textContent = '₹0.00';
    feedbackEl.textContent = '';
    return;
  }

  listEl.className = '';
  listEl.replaceChildren(...products.filter(p => cart.quantity(p.id)).map(p => {
    const qty = cart.quantity(p.id);
    return element('div', 'cart-mini-item', span('', p.name + ' × ' + qty),
      strong(fmtMoney(p.price * qty)));
  }));

  for (const field of ['subtotal', 'discount', 'tax', 'total']) {
    document.getElementById('preview-' + field).textContent = '…';
  }
  feedbackEl.textContent = '';
  post('/api/pricing/preview', { items: items, coupon: couponCode }, function (status, res) {
    if (version !== previewVersion) return;
    if (!res || !res.totals) {
      feedbackEl.className = 'field-hint err';
      feedbackEl.textContent = (res && res.error) || 'Preview unavailable';
      ['subtotal', 'discount', 'tax', 'total'].forEach(function (field) {
        document.getElementById('preview-' + field).textContent = '—';
      });
      return;
    }
    let t = res.totals;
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
