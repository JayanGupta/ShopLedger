var express = require('express');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var router = express.Router();

router.get('/orders', function (req, res) {
  var db = store.read();
  var filters = {
    status: req.query.status || 'all',
    search: req.query.search || '',
    from: req.query.from || '',
    to: req.query.to || ''
  };
  var from = dates.normalizeDateKey(filters.from);
  var to = dates.normalizeDateKey(filters.to);
  if ((filters.from && !from) || (filters.to && !to) || (from && to && from > to)) {
    return res.status(400).json({ error: 'Invalid order date range' });
  }
  res.json(orders.list(db, filters));
});

router.get('/orders/:id', function (req, res) {
  var db = store.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  res.json(o);
});

router.post('/orders', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var cart = inventory.resolveCart(db.products, body.items);
  if (cart.error) return res.status(400).json({ error: cart.error });
  var items = cart.items;
  if (!items.length) {
    return res.status(400).json({ error: 'Pick at least one item to place an order' });
  }
  if ((body.customer != null && typeof body.customer !== 'string') ||
      (body.paymentMode != null && typeof body.paymentMode !== 'string') ||
      (body.coupon != null && typeof body.coupon !== 'string') ||
      (body.status != null && !['completed', 'pending'].includes(body.status))) {
    return res.status(400).json({ error: 'Invalid order details' });
  }

  var stock = inventory.check(db.products, items);
  if (!stock.ok) {
    return res.status(409).json({ error: stock.msg });
  }

  var sub = pricing.subtotal(items);
  var rawCoupon = coupons.normalizeCode(body.coupon);
  if (rawCoupon) {
    var checkCoupon = coupons.validate(rawCoupon, sub);
    if (!checkCoupon.valid) {
      return res.status(400).json({ error: checkCoupon.error });
    }
  }

  var totals = pricing.computeTotals(items, rawCoupon);
  var paymentMode = (body.paymentMode || 'cash').trim().toLowerCase();
  if (!['cash', 'upi', 'khata'].includes(paymentMode)) {
    return res.status(400).json({ error: 'Invalid payment mode' });
  }
  var customerName = (body.customer || '').trim() || 'Walk-in';
  var customerId = null;
  if (body.customerId != null && body.customerId !== '') {
    if (typeof body.customerId !== 'number' && typeof body.customerId !== 'string') {
      return res.status(400).json({ error: 'Invalid customer ID' });
    }
    var custObj = ledger.findCustomer(db, Number(body.customerId));
    if (!custObj) return res.status(400).json({ error: 'Unknown customer' });
    customerId = custObj.id;
    customerName = custObj.name;
  }

  if (paymentMode === 'khata') {
    if (!customerId) {
      return res.status(400).json({ error: 'Select a registered Khata customer account for credit billing' });
    }
    var khataRes = ledger.chargeOrderToKhata(db, customerId, totals.total);
    if (!khataRes.ok) {
      return res.status(409).json({ error: khataRes.error });
    }
  }

  inventory.reserve(db.products, items);

  var order = orders.add(db, {
    customer: customerName,
    customerId: customerId,
    paymentMode: paymentMode,
    status: body.status || 'completed',
    items: items,
    coupon: rawCoupon,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  });

  store.appendAudit(db, 'ORDER_CREATED', 'Order #' + order.id + ' (' + customerName + ') ₹' + order.total.toFixed(2));
  store.write(db);

  res.status(201).json(order);
});

router.post('/orders/:id/cancel', function (req, res) {
  var db = store.read();
  var reason = (req.body && req.body.reason) ? req.body.reason : 'Cancelled from order desk';
  var result = orders.cancel(db, req.params.id, reason);

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(db, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
  store.write(db);

  res.json(result.order);
});

module.exports = router;
