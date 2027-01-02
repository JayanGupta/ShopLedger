import { get } from './http.js';
import { invoice, span, strong, cell, right, row, fmtMoney, renderRows } from './dom.js';
import { products } from './products.js';

export function renderInventoryAuditTable() {
  const rows = products.map(p => {
    const stock = p.sellable ?? p.stock;
    const health = stock === 0 ? span('stock-pill out', 'Depleted')
      : stock <= 2 ? span('stock-pill low', 'Critical (1-2 Left)')
      : stock <= p.reorderLevel ? span('stock-pill low', 'Below Reorder (' + p.reorderLevel + ')')
      : span('stock-pill in', 'Healthy');
    return row(cell(span('sku-code', p.sku)), cell(strong(p.name)), cell(p.category),
      cell(span('hsn-badge', p.hsn)), right(p.gstPercent + '%'), right(fmtMoney(p.price)),
      right(p.stock), right(p.reserved || 0), right(strong(stock)), cell(health));
  });
  renderRows('#inventory-audit-table tbody', rows);
}

export function loadGstReconciliation() {
  get('/api/reports/gst-reconciliation', function (data) {
    if (!data || !data.rows) return;
    let pill = document.getElementById('recon-summary-pill');
    if (data.mismatchCount > 0) {
      pill.className = 'status-pill cancelled';
      pill.textContent = data.mismatchCount + ' of ' + data.totalChecked + ' Orders Mismatched (Δ ' + fmtMoney(data.totalDelta) + ')';
    } else {
      pill.className = 'status-pill completed';
      pill.textContent = 'All ' + data.totalChecked + ' Active Invoices Balanced';
    }

    const rows = data.rows.map(r => {
      const badge = r.matched ? span('status-pill completed', 'Matched') : span('status-pill cancelled', r.missingInvoice ? 'Missing invoice' : 'Mismatch');
      const delta = right((r.delta > 0 ? '+' : '') + fmtMoney(r.delta));
      delta.style.cssText = r.matched ? 'color:#15803d' : 'color:#b91c1c;font-weight:700';
      return row(cell(r.missingInvoice ? '#' + r.orderId : invoice(r.orderId, '#' + r.orderId)), cell(r.date), cell(r.customer),
        cell(r.coupon ? span('gst-badge', r.coupon) : '-'), right(fmtMoney(r.ledgerSubtotal)),
        right('-' + fmtMoney(r.ledgerDiscount)), right(fmtMoney(r.ledgerTax)), right(strong(fmtMoney(r.ledgerTotal))),
        right('-' + fmtMoney(r.invoiceDiscount)), right(fmtMoney(r.invoiceTax)),
        right(strong(fmtMoney(r.invoiceTotal))), delta, cell(badge));
    });
    renderRows('#recon-table tbody', rows);
  });
}
