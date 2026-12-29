var express = require('express');
var config = require('../config');
var lazyStore = require('../lib/lazyStore');
var reports = require('../lib/reports');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var authz = require('../lib/auth/authorization');

function createRouter(options) {
  options = options || {};
  var dataStore = options.store || lazyStore;
  var csrfProtection = options.csrfProtection || function (req, res) { return res.status(403).json({ error: 'Invalid CSRF token' }); };
  var dashboardAccess = authz.requireRole('Manager', 'Administrator');
  var gstAccess = authz.requireRole('Finance', 'Administrator');
  var previewAccess = authz.requireRole('Administrator', 'Manager', 'Finance', 'Cashier', 'Customer');
  var exportAccess = authz.requireRole('Administrator');
  var router = express.Router();

router.get('/reports/dashboard', dashboardAccess, function (req, res) {
  var db = dataStore.read();
  res.json({
    shop: config.shop,
    summary: reports.getDashboardSummary(db),
    recentAudit: (db.auditLog || []).slice(0, 12)
  });
});

router.get('/reports/gst-reconciliation', gstAccess, function (req, res) {
  var db = dataStore.read();
  res.json(reports.getGstReconciliation(db));
});

// Cart live preview calculation for the POS drawer
router.post('/pricing/preview', previewAccess, csrfProtection, function (req, res) {
  var db = dataStore.read();
  var body = req.body || {};
  var rawItems = body.items || [];
  var resolved = [];

  for (var i = 0; i < rawItems.length; i++) {
    var p = null;
    for (var j = 0; j < db.products.length; j++) {
      if (db.products[j].id == rawItems[i].id) {
        p = db.products[j];
        break;
      }
    }
    if (p && rawItems[i].qty > 0) {
      resolved.push({
        id: p.id,
        name: p.name,
        hsn: p.hsn,
        price: p.price,
        qty: Number(rawItems[i].qty)
      });
    }
  }

  var sub = pricing.subtotal(resolved);
  var code = coupons.normalizeCode(body.coupon);
  var couponStatus = coupons.validate(code, sub);
  var totals = pricing.computeTotals(resolved, couponStatus.valid ? code : '');

  res.json({
    totals: totals,
    couponStatus: couponStatus
  });
});

router.get('/admin/export', exportAccess, function (req, res) {
  return res.json(dataStore.read());
});

  return router;
}

module.exports = createRouter();
module.exports.createRouter = createRouter;
