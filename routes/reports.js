var express = require('express');
var config = require('../config');
var store = require('../lib/store');
var reports = require('../lib/reports');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');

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
  var body = req.body || {};
  var rawItems = body.items ?? [];
  if (!Array.isArray(rawItems)) {
    return res.status(400).json({ error: 'Expected a list of items' });
  }
  var resolved = [];

  for (var i = 0; i < rawItems.length; i++) {
    var qty = inventory.parseOrderQuantity(rawItems[i]?.qty);
    if (qty === null) {
      return res.status(400).json({ error: 'Each quantity must be a positive whole number' });
    }
    var p = inventory.find(db.products, rawItems[i].id);
    if (!p) {
      return res.status(400).json({ error: 'Unknown product ID ' + rawItems[i].id });
    }
    resolved.push({
      id: p.id,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: qty
    });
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

router.get('/admin/export', function (req, res) {
  if (req.query.key != config.adminKey) return res.sendStatus(403);
  res.json(store.read());
});

module.exports = router;
