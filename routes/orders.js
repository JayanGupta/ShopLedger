'use strict';
const router = require('express').Router();
router.param('id', require('./http').checkId);
const { command } = require('./http');
const service = require('../services/orders');
const dateKey = require('../lib/dates').toComparableDateKey;

router.get('/operation-receipt', (req,res) => require('./http').json(res, () =>
  require('../services/operation').receipt(require('../lib/access').current(),req.get('Idempotency-Key'))));

router.get('/orders', function (req, res) {
  const { status, search, from, to, cursor, limit = '25' } = req.query;
  if ([status, search, from, to, cursor, limit].some(v => v != null && typeof v !== 'string') ||
      (status && !['completed','cancelled','pending','all'].includes(status)) ||
      (cursor && (!dateKey(cursor.slice(0,4)+'-'+cursor.slice(4,6)+'-'+cursor.slice(6,8)) ||
        !require('../lib/inventory').positiveInteger(cursor.slice(9)))) ||
      !/^([1-9]\d?|100)$/.test(limit) || (cursor && !/^\d{8}-\d+$/.test(cursor)) ||
      (from && !dateKey(from)) || (to && !dateKey(to)) || (from && to && dateKey(from) > dateKey(to))) {
    return res.status(400).json({ error: 'Invalid page or date range' });
  }
  const page = service.list({
    status, search, from:dateKey(from), to:dateKey(to), cursor, limit:Number(limit)
  });
  res.json(page);
});

router.get('/orders/:id', function (req, res) {
  const o = service.find(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  res.json(o);
});

router.post('/orders', command(201, service.placeOrder));
router.post('/orders/:id/cancel', command(200, (context, params) => service.cancelOrder(params.id, context)));
router.post('/orders/:id/complete', command(200, (context, params) => service.completeOrder(params.id, context)));

module.exports = router;
