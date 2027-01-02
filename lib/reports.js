var inventory = require('./inventory');
var ledger = require('./ledger');
const { splitCgstSgst } = require('./tax');

const { round2, paise, rupees, share } = require('./money');

exports.getDashboardSummary = function (db) {
  var orders = db.orders || [];
  var activeOrders = orders.filter(function (o) {
    return (o.status || 'completed') !== 'cancelled';
  });

  var grossRevenue = 0;
  var totalTaxCollected = 0;
  var totalDiscountGiven = 0;
  var pendingCount = 0;
  var cancelledCount = 0;

  for (var i = 0; i < orders.length; i++) {
    var o = orders[i];
    if (o.status === 'cancelled') {
      cancelledCount++;
      continue;
    }
    if (o.status === 'pending') {
      pendingCount++;
    }
    grossRevenue += Number(o.total || 0);
    totalTaxCollected += Number(o.tax || 0);
    totalDiscountGiven += Number(o.discount || 0);
  }

  var customers = ledger.listCustomers(db);
  var totalKhataReceivable = 0;
  for (var j = 0; j < customers.length; j++) {
    totalKhataReceivable += Number(customers[j].balance || 0);
  }

  var invSummary = inventory.summarize(db.products || []);
  var recon = exports.getGstReconciliation(db);

  return {
    grossRevenue: round2(grossRevenue),
    totalTaxCollected: round2(totalTaxCollected),
    totalDiscountGiven: round2(totalDiscountGiven),
    totalOrders: orders.length,
    activeOrdersCount: activeOrders.length,
    pendingCount: pendingCount,
    cancelledCount: cancelledCount,
    totalKhataReceivable: round2(totalKhataReceivable),
    inventory: invSummary,
    reconciliationMismatchCount: recon.mismatchCount,
    reconciliationTotalDelta: recon.totalDelta
  };
};

// Reconstruct from frozen lines only. Never apply today's coupons or rates.
function invoiceFigures(order) {
  const stored = order.invoiceTotals;
  const lines = stored?.lines || [];
  let gross = 0, discount = 0, tax = 0;
  let rateMismatch = false;
  for (const line of lines) {
    const taxable = paise(line.gross) - paise(line.discount);
    if (!Number.isFinite(line.gstPercent) ||
        share(taxable, Math.round(line.gstPercent * 100), 10000) !== paise(line.tax)) rateMismatch = true;
    gross += paise(line.gross);
    discount += paise(line.discount);
    tax += paise(line.tax);
  }
  const split = splitCgstSgst(rupees(tax));
  const total = gross - discount + tax;
  const matched = !order.missingInvoice && lines.length > 0 && lines.length === order.items.length &&
    gross === paise(order.subtotal) && discount === paise(order.discount) &&
    tax === paise(order.tax) && total === paise(order.total) &&
    split.cgst === stored.cgst && split.sgst === stored.sgst;
  return {matched:matched && !rateMismatch, rateMismatch, discount:rupees(discount), tax:rupees(tax), total:rupees(total)};
}

exports.getGstReconciliation = function (db, includeCancelled = false) {
  var orders = db.orders || [];
  var rows = [];
  var mismatchCount = 0;
  var totalDelta = 0;

  for (var i = 0; i < orders.length; i++) {
    var o = orders[i];
    if (!includeCancelled && o.status === 'cancelled') continue;

    const inv = invoiceFigures(o);
    const delta = round2(inv.total - o.total);
    const matched = inv.matched;

    if (!matched) {
      mismatchCount++;
      totalDelta = round2(totalDelta + Math.abs(delta));
    }

    rows.push({
      orderId: o.id,
      date: o.date,
      customer: o.customer || 'Walk-in',
      coupon: o.coupon || '',
      ledgerSubtotal: round2(o.subtotal),
      ledgerDiscount: round2(o.discount),
      ledgerTax: round2(o.tax),
      ledgerTotal: round2(o.total),
      invoiceDiscount: inv.discount,
      invoiceTax: inv.tax,
      invoiceTotal: inv.total,
      delta: delta,
      ...(o.missingInvoice ? {missingInvoice:true} : {}),
      ...(inv.rateMismatch ? {rateMismatch:true} : {}),
      matched: matched
    });
  }

  return {
    totalChecked: rows.length,
    mismatchCount: mismatchCount,
    totalDelta: totalDelta,
    rows: rows
  };
};
