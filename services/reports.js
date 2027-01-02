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

exports.reconcile = () => reports.getGstReconciliation(shop.read('orders'));
exports.exportData = () => shop.read();
