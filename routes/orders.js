var express = require('express');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var cart = require('../lib/cart');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var router = express.Router();

router.get('/orders', function (req, res) {
  if (Object.values(req.query).some(value => typeof value !== 'string')) {
    return res.status(400).json({ error: 'Use a single value for each filter' });
  }
  var db = store.read();
  var filters = {
    status: req.query.status || 'all',
    search: req.query.search || '',
    from: req.query.from || '',
    to: req.query.to || ''
  };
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
  var quote = cart.quote(db.products, body);
  if (quote.error) return res.status(400).json({ error: quote.error });
  var items = quote.items;
  var stock = inventory.check(db.products, items);
  if (!stock.ok) return res.status(409).json({ error: stock.msg });
  if (!quote.couponStatus.valid) return res.status(400).json({ error: quote.couponStatus.error });

  var totals = quote.totals;
  var rawCoupon = quote.code;
  var paymentMode = body.paymentMode ?? 'cash';
  if (typeof paymentMode === 'string') paymentMode = paymentMode.toLowerCase();
  if (!['cash', 'upi', 'khata'].includes(paymentMode) ||
      !['pending', 'completed'].includes(body.status ?? 'completed') ||
      typeof (body.customer ?? '') !== 'string') {
    return res.status(400).json({ error: 'Invalid payment mode, status or customer' });
  }
  var customerName = (body.customer || '').trim() || 'Walk-in';
  var customerId = cart.positiveInteger(body.customerId);
  if (body.customerId != null && !customerId) {
    return res.status(400).json({ error: 'Invalid customer ID' });
  }
  if (customerId) {
    var custObj = ledger.findCustomer(db, customerId);
    if (!custObj) return res.status(400).json({ error: 'Unknown customer' });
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
    lines: totals.lines,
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
