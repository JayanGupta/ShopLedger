'use strict';
const shop = require('../repositories/shop');
const reports = require('../lib/reports');
let cached;

exports.dashboard = function () {
  const stamp = shop.version();
  if (!cached || cached.db !== stamp.db || cached.local !== stamp.local || cached.remote !== stamp.remote) {
    const data = shop.read();
    cached = { ...stamp, value: {
      summary: reports.getDashboardSummary(data),
      recentAudit: data.auditLog.slice(0,12)
    }};
  }
  return cached.value;
};

exports.reconcile = () => reports.getGstReconciliation(shop.read('orders'));
exports.exportData = () => shop.read();
