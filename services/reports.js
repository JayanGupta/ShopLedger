'use strict';
const shop = require('../repositories/shop');
const reports = require('../lib/reports');
let cached;

exports.dashboard = function () {
  const stamp = shop.version();
  if (!cached || cached.db !== stamp.db || cached.local !== stamp.local || cached.remote !== stamp.remote) {
    cached = { ...stamp, value: require('../repositories/reports').dashboard(stamp.db) };
  }
  return cached.value;
};

exports.reconcile = function(filters) {
  if (!filters) return reports.getGstReconciliation(shop.read('orders'));
  const {totals,orders} = require('../repositories/reports').page(filters);
  return {totalChecked:totals.activeOrdersCount,mismatchCount:totals.reconciliationMismatchCount,
    totalDelta:totals.reconciliationTotalDelta,rows:reports.getGstReconciliation({orders}).rows,
    page:filters.page,hasMore:filters.page*filters.limit < totals.activeOrdersCount};
};
exports.exportData = () => shop.read();
