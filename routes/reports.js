var express = require('express');
var config = require('../config');
var store = require('../lib/store');
var reports = require('../lib/reports');
var cart = require('../lib/cart');

var router = express.Router();

router.get('/reports/dashboard', function (req, res) {
  var db = store.read();
  res.json({
    shop: config.shop,
    summary: reports.getDashboardSummary(db),
    recentAudit: (db.auditLog || []).slice(0, 12)
  });
});

router.get('/reports/gst-reconciliation', function (req, res) {
  var db = store.read();
  res.json(reports.getGstReconciliation(db));
});

// Cart live preview calculation for the POS drawer
router.post('/pricing/preview', function (req, res) {
  var db = store.read();
  var quote = cart.quote(db.products, req.body || {});
  if (quote.error) return res.status(400).json({ error: quote.error });
  res.json({ totals: quote.totals, couponStatus: quote.couponStatus });
});

router.get('/admin/export', function (req, res) {
  if (!config.adminKey || req.get('Authorization') !== 'Bearer ' + config.adminKey) {
    return res.sendStatus(403);
  }
  res.set('Cache-Control', 'no-store');
  res.json(store.read());
});

module.exports = router;
