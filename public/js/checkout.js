import { cart } from './cart.js';
import { products } from './products.js';
import { abandonRetry, post } from './http.js';
import { strong, invoice, fmtMoney } from './dom.js';
import { renderCatalogTable } from './catalog.js';
import { updateCartPreview } from './preview.js';


function resetSale() {
  cart.clear();
  document.getElementById('coupon').value = '';
  document.getElementById('customer').value = '';
  document.getElementById('customer-select').value = '';
  document.getElementById('walkin-name-group').style.display = '';
  document.getElementById('payment-mode').value = 'cash';
  document.getElementById('order-status').value = 'completed';
}

export function bindCheckout(refreshShop) {
  document.getElementById('promo-chips').onclick = ({ target }) => {
    const chip = target.closest('.promo-chip');
    if (!chip) return;
    document.getElementById('coupon').value = chip.dataset.code;
    updateCartPreview();
  };

  document.getElementById('coupon').oninput = function () {
    updateCartPreview();
  };

  document.getElementById('customer-select').onchange = function () {
    let val = this.value;
    let walkinGroup = document.getElementById('walkin-name-group');
    if (val) {
      walkinGroup.style.display = 'none';
    } else {
      walkinGroup.style.display = '';
    }
  };

  document.getElementById('clear-cart').onclick = async function () {
    if (document.getElementById('catalog').inert || !await abandonRetry('/api/orders')) return;
    resetSale();
    document.getElementById('msg').className = '';
    document.getElementById('msg').textContent = '';
    renderCatalogTable();
    updateCartPreview();
  };

  document.getElementById('place').onclick = function () {
    let items = cart.items(products);
    let msg = document.getElementById('msg');
    if (!items.length) {
      msg.className = 'err';
      msg.textContent = 'Pick at least one item from the catalog';
      return;
    }

    let selectedCustId = document.getElementById('customer-select').value;
    let payload = {
      items: items,
      customerId: selectedCustId ? Number(selectedCustId) : null,
      customer: document.getElementById('customer').value,
      paymentMode: document.getElementById('payment-mode').value,
      status: document.getElementById('order-status').value,
      coupon: document.getElementById('coupon').value
    };

    let place = document.getElementById('place');
    if (place.disabled) return;
    place.disabled = true;
    document.getElementById('catalog').inert = true;
    return post('/api/orders', payload, function (status, res) {
      document.getElementById('catalog').inert = false;
      place.disabled = false;
      if (status === 201) {
        resetSale();
        msg.className = 'ok';
        msg.replaceChildren(strong('Order #' + res.id + ' placed!'),
          ' Ledger Total: ' + fmtMoney(res.total) + ' · ', invoice(res.id, 'Open GST Invoice', ''));
        renderCatalogTable();
        updateCartPreview();
        refreshShop();
      } else {
        msg.className = 'err';
        msg.textContent = (res && res.error) ? res.error : 'Order failed';
      }
    });
  };
}
