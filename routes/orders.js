var express = require('express');
var lazyStore = require('../lib/lazyStore');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var authz = require('../lib/auth/authorization');
var businessTransaction = require('../lib/businessTransaction');
var idempotency = require('../lib/idempotency');

var INITIAL_ORDER_STATUSES = ['completed', 'pending'];

function createRouter(options) {
  options = options || {};
  var dataStore = options.store || lazyStore;
  var csrfProtection = options.csrfProtection || function (req, res) { return res.status(403).json({ error: 'Invalid CSRF token' }); };
  var anyOrderReader = authz.requireRole('Cashier', 'Manager', 'Finance', 'Administrator', 'Customer');
  var createOrder = authz.requireRole('Cashier', 'Manager', 'Administrator');
  var cancelOrder = authz.requireRole('Manager', 'Administrator');
  var router = express.Router();

router.get('/orders', anyOrderReader, function (req, res) {
  var db = dataStore.read();
  var filters = {
    status: req.query.status || 'all',
    search: req.query.search || '',
    from: req.query.from || '',
    to: req.query.to || ''
  };
  var result = orders.list(db, filters);
  if (req.auth.roles.indexOf('Customer') !== -1 &&
      !authz.hasAnyRole(req, ['Cashier', 'Manager', 'Finance', 'Administrator'])) {
    result = result.filter(function (order) { return authz.isCustomerOwner(req, order.customerId); });
  }
  res.json(result);
});

router.get('/orders/:id', anyOrderReader, function (req, res) {
  var db = dataStore.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  if (req.auth.roles.indexOf('Customer') !== -1 &&
      !authz.hasAnyRole(req, ['Cashier', 'Manager', 'Finance', 'Administrator']) &&
      !authz.isCustomerOwner(req, o.customerId)) return res.status(404).json({ error: 'Order not found' });
  res.json(o);
});

router.post('/orders', createOrder, csrfProtection, function (req, res) {
  var body = req.body || {};
  var idem = idempotency.prepare(req, 'order.create', body);
  if (!idem.ok) return res.status(400).json({ error: idem.error });
  var initialStatus = body.status === undefined ? 'completed' : body.status;
  if (INITIAL_ORDER_STATUSES.indexOf(initialStatus) === -1) {
    return res.status(400).json({ error: 'Invalid initial order status' });
  }
  var outcome = businessTransaction.run(dataStore, function (db) {
    var prior = idempotency.check(db, idem);
    if (prior) return prior;
    var items = [];

    if (!Array.isArray(body.items) || !body.items.length) {
      return { commit: false, status: 400, error: 'Pick at least one item to place an order' };
    }

    for (var i = 0; i < body.items.length; i++) {
      var requestedItem = body.items[i];
      if (!requestedItem || typeof requestedItem !== 'object' || Array.isArray(requestedItem)) {
        return { commit: false, status: 400, error: 'Each order item must be an object' };
      }
      var q = requestedItem.qty;
      if (typeof q !== 'number' || !Number.isFinite(q) || !Number.isInteger(q) || q <= 0) {
        return { commit: false, status: 400, error: 'Quantity must be a positive integer' };
      }

      var p = inventory.find(db.products, requestedItem.id);
      if (!p) {
        return { commit: false, status: 400, error: 'Unknown product ID ' + requestedItem.id };
      }

      // Note: hsn is stored on line items; tax slab is resolved via lib/tax.js
      items.push({ id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: q });
    }

    var stock = inventory.check(db.products, items);
    if (!stock.ok) return { commit: false, status: 409, error: stock.msg };

    var sub = pricing.subtotal(items);
    var rawCoupon = coupons.normalizeCode(body.coupon);
    if (rawCoupon) {
      var checkCoupon = coupons.validate(rawCoupon, sub);
      if (!checkCoupon.valid) return { commit: false, status: 400, error: checkCoupon.error };
    }

    var totals = pricing.computeTotals(items, rawCoupon);
    var paymentMode = (body.paymentMode || 'cash').toLowerCase();
    var customerName = (body.customer || '').trim() || 'Walk-in';
    var customerId = body.customerId ? Number(body.customerId) : null;

    if (customerId) {
      var custObj = ledger.findCustomer(db, customerId);
      if (custObj) customerName = custObj.name;
    }

    if (paymentMode === 'khata') {
      if (!customerId) {
        return { commit: false, status: 400, error: 'Select a registered Khata customer account for credit billing' };
      }
      var khataRes = ledger.chargeOrderToKhata(db, customerId, totals.total);
      if (!khataRes.ok) return { commit: false, status: 409, error: khataRes.error };
    }

    inventory.reserve(db.products, items);
    var order = orders.add(db, {
      customer: customerName,
      customerId: customerId,
      paymentMode: paymentMode,
      status: initialStatus,
      items: items,
      coupon: rawCoupon,
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      total: totals.total
    });
    dataStore.appendAudit(db, 'ORDER_CREATED', 'Order #' + order.id + ' (' + customerName + ') ₹' + order.total.toFixed(2));
    idempotency.record(db, idem, 201, order);
    return { commit: true, status: 201, body: order };
  });

  if (outcome.replay) return res.status(outcome.status).json(outcome.body);
  if (!outcome.commit) return res.status(outcome.status).json({ error: outcome.error });
  return res.status(outcome.status).json(outcome.body);
});

router.post('/orders/:id/cancel', cancelOrder, csrfProtection, function (req, res) {
  var reason = (req.body && req.body.reason) ? req.body.reason : 'Cancelled from order desk';
  var outcome = businessTransaction.run(dataStore, function (db) {
    var result = orders.cancel(db, req.params.id, reason);
    if (!result.ok) return { commit: false, status: 400, error: result.error };
    dataStore.appendAudit(db, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
    return { commit: true, status: 200, body: result.order };
  });

  if (!outcome.commit) return res.status(outcome.status).json({ error: outcome.error });
  return res.json(outcome.body);
});

  return router;
}

module.exports = createRouter();
module.exports.createRouter = createRouter;
