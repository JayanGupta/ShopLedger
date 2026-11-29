var dates = require('./dates');
var inventory = require('./inventory');
var ledger = require('./ledger');

exports.add = function (db, orderData) {
  var order = {
    id: db.nextOrderId++,
    date: orderData.date || dates.today(),
    customer: orderData.customer || 'Walk-in',
    customerId: orderData.customerId || null,
    paymentMode: orderData.paymentMode || 'cash',
    status: orderData.status || 'completed',
    items: orderData.items || [],
    coupon: orderData.coupon || '',
    subtotal: orderData.subtotal,
    discount: orderData.discount,
    tax: orderData.tax,
    total: orderData.total
  };
  if (orderData.billingBreakdown) {
    order.billingBreakdown = JSON.parse(JSON.stringify(orderData.billingBreakdown));
  }

  db.orders.push(order);
  return order;
};

exports.get = function (db, id) {
  for (var i = 0; i < db.orders.length; i++) {
    if (db.orders[i].id == id) return db.orders[i];
  }
  return null;
};

// Added Aug 2021 (Rohit): cancel an order and release its inventory
exports.cancel = function (db, id, reason) {
  var order = exports.get(db, id);
  if (!order) return { ok: false, error: 'Order not found' };
  var status = order.status || 'completed';
  if (status === 'cancelled') {
    return { ok: false, error: 'Order #' + order.id + ' is already cancelled' };
  }
  if (status !== 'pending' && status !== 'completed') {
    return { ok: false, error: 'Order #' + order.id + ' cannot be cancelled from status ' + status };
  }

  // Release before changing status so a missing product leaves the order unchanged.
  inventory.release(db.products, order.items);
  order.status = 'cancelled';
  order.cancelledAt = dates.today();
  order.cancelReason = reason || 'Cancelled by operator';

  if (order.paymentMode === 'khata' && order.customerId) {
    ledger.reverseOrderDebit(db, order.customerId, order.total);
  }

  return { ok: true, order: order };
};

// Lists orders with optional search, status, and date range filters (newest first)
exports.list = function (db, filters) {
  var opts = filters || {};
  var list = db.orders.slice();

  if (opts.status && opts.status !== 'all') {
    list = list.filter(function (o) {
      return (o.status || 'completed') === opts.status;
    });
  }

  if (opts.search) {
    var q = String(opts.search).toLowerCase().trim();
    list = list.filter(function (o) {
      var idMatch = String(o.id).indexOf(q) !== -1;
      var custMatch = String(o.customer || 'Walk-in').toLowerCase().indexOf(q) !== -1;
      var couponMatch = String(o.coupon || '').toLowerCase().indexOf(q) !== -1;
      return idMatch || custMatch || couponMatch;
    });
  }

  var from = opts.from ? dates.parseTimestamp(opts.from, false) : null;
  var to = opts.to ? dates.parseTimestamp(opts.to, true) : null;
  if (from !== null) {
    list = list.filter(function (o) {
      var timestamp = dates.parseTimestamp(o.date, false);
      return timestamp !== null && timestamp >= from;
    });
  }
  if (to !== null) {
    list = list.filter(function (o) {
      var timestamp = dates.parseTimestamp(o.date, false);
      return timestamp !== null && timestamp <= to;
    });
  }

  return list.sort(function (a, b) {
    var aTime = dates.parseTimestamp(a.date, false);
    var bTime = dates.parseTimestamp(b.date, false);
    if (aTime === null && bTime === null) return Number(b.id) - Number(a.id);
    if (aTime === null) return 1;
    if (bTime === null) return -1;
    if (aTime === bTime) return Number(b.id) - Number(a.id);
    return bTime - aTime;
  });
};
