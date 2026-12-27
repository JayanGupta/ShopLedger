'use strict';
const router = require('express').Router();
const config = require('../config');
const reports = require('../services/reports');
const catalog = require('../services/catalog');
const { json } = require('./http');

router.get('/reports/dashboard', (req, res) => res.json({ shop: config.shop, ...reports.dashboard() }));
router.get('/reports/gst-reconciliation', (req, res) => res.json(reports.reconcile()));
router.post('/pricing/preview', (req, res) => json(res, () => catalog.preview(req.body || {})));

router.get('/admin/export', (req, res) => {
  if (!config.adminKey || req.get('X-Admin-Key') !== config.adminKey) return res.sendStatus(403);
  res.json(reports.exportData());
});

module.exports = router;
