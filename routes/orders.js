var express = require('express');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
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
  var items = [];

  if (!Array.isArray(body.items) || !body.items.length) {
    return res.status(400).json({ error: 'Pick at least one item to place an order' });
  }

  for (var i = 0; i < body.items.length; i++) {
    if (!body.items[i] || typeof body.items[i] !== 'object') {
      return res.status(400).json({ error: 'Invalid order item entry' });
    }
    var p = inventory.find(db.products, body.items[i].id);
    if (!p) {
      return res.status(400).json({ error: 'Unknown product ID ' + body.items[i].id });
    }
    var rawQty = body.items[i].qty;
    var q = NaN;
    if (typeof rawQty === 'number') {
      q = rawQty;
    } else if (typeof rawQty === 'string' && /^\d+$/.test(rawQty.trim())) {
      q = Number(rawQty.trim());
    }
    if (!Number.isSafeInteger(q) || q < 1) {
      return res.status(400).json({ error: 'Quantity must be a positive integer for ' + p.name });
    }

    // Note: hsn is stored on line items; tax slab is resolved via lib/tax.js
    items.push({
      id: p.id,
      sku: p.sku,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: q
    });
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
  var paymentMode = typeof body.paymentMode === 'string' && body.paymentMode.trim()
    ? body.paymentMode.trim().toLowerCase()
    : 'cash';
  if (['cash', 'upi', 'card', 'khata', 'neft', 'bank', 'cheque'].indexOf(paymentMode) === -1) {
    return res.status(400).json({ error: 'Invalid payment mode' });
  }
  var customerName = typeof body.customer === 'string'
    ? (body.customer.replace(/[\r\n\x00-\x1f\x7f]/g, ' ').trim().slice(0, 120) || 'Walk-in')
    : 'Walk-in';
  var orderStatus = 'completed';
  if (body.status != null && body.status !== '') {
    if (body.status !== 'completed' && body.status !== 'pending') {
      return res.status(400).json({ error: 'Invalid initial order status' });
    }
    orderStatus = body.status;
  }
  var customerId = body.customerId ? Number(body.customerId) : null;

  if (customerId) {
    var custObj = ledger.findCustomer(db, customerId);
    if (custObj) {
      customerName = custObj.name;
    }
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
    status: orderStatus,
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
  var reason = (req.body && typeof req.body.reason === 'string' && req.body.reason.trim())
    ? req.body.reason.replace(/[\r\n\x00-\x1f\x7f]/g, ' ').trim().slice(0, 200)
    : 'Cancelled from order desk';
  var result = orders.cancel(db, req.params.id, reason);

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(db, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
  store.write(db);

  res.json(result.order);
});

module.exports = router;
