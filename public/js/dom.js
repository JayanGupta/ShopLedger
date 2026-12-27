export function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export const span = (cls, value) => element('span', cls, String(value));
export const strong = value => element('strong', '', String(value));
export const cell = (...values) => element('td', '', ...values);
export const right = (...values) => element('td', 'r', ...values);
export const row = (...cells) => element('tr', '', ...cells);

export function emptyRow(columns, text) {
  const message = element('td', 'c', text);
  message.colSpan = columns;
  message.style.cssText = 'padding:24px;color:#64748b';
  return row(message);
}

export function invoice(id, label, cls = 'btn-link') {
  const link = element('a', cls, label + ' ↗');
  link.href = '/orders/' + encodeURIComponent(id) + '/invoice';
  link.target = '_blank';
  return link;
}

export function fmtMoney(value) {
  return '₹' + Number(value || 0).toFixed(2);
}

// Reuse the actual column headings as labels in compact layouts.
export function renderRows(selector, rows) {
  const body = document.querySelector(selector);
  const headings = body.closest?.('table').tHead.rows[0].cells;
  if (headings) {
    for (const tr of rows) {
      Array.from(tr.cells).forEach((td, index) => {
        if (td.colSpan === 1) td.dataset.label = headings[index].textContent;
      });
    }
  }
  body.replaceChildren(...rows);
}
