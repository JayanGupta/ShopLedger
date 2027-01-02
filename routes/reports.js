'use strict';
const router = require('express').Router();
const config = require('../config');
const reports = require('../services/reports');
const catalog = require('../services/catalog');
const { json } = require('./http');

function sendReport(res,next,filters) {
  reports.readReport(filters).then(data=>{
    if (!res.destroyed) res.json(filters ? data : {shop:config.shop,...data});
  }).catch(next);
}
router.get('/reports/dashboard', (req,res,next) => sendReport(res,next));
router.get('/reports/gst-reconciliation', (req, res, next) => {
  const {from='',to='',limit='25',page='1'} = req.query;
  // Preserve full reports for existing clients without pagination parameters.
  if (!Object.keys(req.query).length) {
    res.type('json');
    return require('node:stream').pipeline(require('node:stream').Readable.from(reports.fullReport()),res,
      err=>{ if (err && !res.destroyed) next(err); });
  }
  const dateKey = require('../lib/dates').toComparableDateKey;
  if ([from,to,limit,page].some(v=>typeof v !== 'string') ||
      !/^([1-9]\d?|100)$/.test(limit) || !/^[1-9]\d{0,8}$/.test(page) ||
      (from && !dateKey(from)) || (to && !dateKey(to)) || (from && to && dateKey(from)>dateKey(to)))
    return res.status(400).json({error:'Invalid date range or page'});
  sendReport(res,next,{from:dateKey(from)||'00000000',to:dateKey(to)||'99999999',
    page:Number(page),limit:Number(limit)});
});
router.post('/pricing/preview', (req, res) => json(res, () => catalog.preview(req.body || {})));

router.get('/admin/export', (req, res) => {
  if (!config.adminKey || req.get('X-Admin-Key') !== config.adminKey) return res.sendStatus(403);
  res.json(reports.exportData());
});

module.exports = router;
