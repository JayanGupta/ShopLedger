import { cart } from './cart.js';
import { products } from './products.js';
import { updateCartPreview } from './preview.js';
import { element, span, strong, cell, right, row, emptyRow, fmtMoney } from './dom.js';

let activeCategory = 'all';

function stepper(id, name) {
  function button(step) {
    const btn = element('button', 'qty-btn', step > 0 ? '+' : '-');
    btn.setAttribute('aria-label', (step > 0 ? 'Increase ' : 'Decrease ') + name);
    btn.type = 'button';
    Object.assign(btn.dataset, { product: id, step });
    return btn;
  }
  const input = element('input');
  Object.assign(input, { type: 'number', min: 0, value: cart.quantity(id), id: 'qty-' + id });
  input.dataset.product = id;
  input.setAttribute('aria-label', name + ' quantity');
  input.inputMode = 'numeric';
  return element('td', 'c', element('div', 'qty-stepper', button(-1), input, button(1)));
}

export function renderCatalogTable() {
  const search = document.getElementById('pos-search').value.toLowerCase().trim();
  const rows = [];
  for (const p of products) {
    if (activeCategory !== 'all' && p.category !== activeCategory) continue;
    if (![p.name, p.sku, p.hsn].some(v => String(v).toLowerCase().includes(search))) continue;
    const stock = p.sellable ?? p.stock;
    const available = right(stock <= 0 ? span('stock-pill out', 'Out of Stock (0)')
      : stock <= 2 ? span('stock-pill low', stock + ' Left (Low)')
      : span('stock-pill in', stock + ' Available'));
    if (p.reserved) available.append(element('div', 'prod-cat',
      'Physical: ' + p.stock + ' · Reserved: ' + p.reserved));
    const productRow = row(
      cell(element('div', '', span('sku-code', p.sku), span('prod-name', p.name)),
        element('div', 'prod-cat', p.category + ' · per ' + (p.unit || 'unit'))),
      cell(span('hsn-badge', 'HSN ' + p.hsn), span('gst-badge', p.gstPercent + '% GST')),
      right(strong(fmtMoney(p.price))), available, stepper(p.id, p.name));
    productRow.classList.toggle('selected', cart.quantity(p.id) > 0);
    rows.push(productRow);
  }
  if (!rows.length) rows.push(emptyRow(5, 'No products match the current filter.'));
  document.querySelector('#products tbody').replaceChildren(...rows);
}

function changeQuantity(id, value) {
  const input = document.getElementById('qty-' + id);
  input.value = cart.set(id, value);
  input.closest('tr').classList.toggle('selected', cart.quantity(id) > 0);
  updateCartPreview();
}

export function bindCatalog() {
  const table = document.getElementById('products');
  table.onclick = ({ target }) => {
    const { product, step } = target.dataset;
    if (step) changeQuantity(Number(product), cart.quantity(Number(product)) + Number(step));
  };
  table.onchange = ({ target }) => {
    if (target.dataset.product) changeQuantity(Number(target.dataset.product), target.value);
  };
  document.getElementById('pos-search').oninput = renderCatalogTable;
  document.getElementById('pos-categories').onclick = ({ target }) => {
    const button = target.closest('.cat-pill');
    if (!button) return;
    activeCategory = button.dataset.cat;
    for (const item of document.querySelectorAll('#pos-categories .cat-pill')) {
      item.setAttribute('aria-pressed', String(item === button));
      item.classList.toggle('active', item === button);
    }
    renderCatalogTable();
  };
}
