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
  if (order.status === 'cancelled') {
    return { ok: false, error: 'Order #' + order.id + ' is already cancelled' };
  }

  var khata = order.paymentMode === 'khata';
  if (khata && !ledger.findCustomer(db, order.customerId)) {
    return { ok: false, error: 'Khata customer account not found' };
  }
  if (khata && (!Number.isFinite(order.total) || order.total < 0)) {
    return { ok: false, error: 'Invalid Khata order total' };
  }

  var restored = inventory.release(db.products, order.items);
  if (!restored.ok) return { ok: false, error: restored.msg };

  order.status = 'cancelled';
  order.cancelledAt = dates.today();
  order.cancelReason = reason || 'Cancelled by operator';

  // If billed to customer khata, reverse the debit on their credit account
  if (khata) {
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

  var from = dates.normalizeDateKey(opts.from);
  var to = dates.normalizeDateKey(opts.to);
  if ((opts.from && !from) || (opts.to && !to) || (from && to && from > to)) return [];

  // Keep undated records last, but never include them in a bounded search.
  return list.map(function (order) {
    return { order: order, key: dates.normalizeDateKey(order.date) };
  }).filter(function (row) {
    if (!row.key) return !from && !to;
    return (!from || row.key >= from) && (!to || row.key <= to);
  }).sort(function (a, b) {
    if (a.key === b.key) return b.order.id - a.order.id;
    return a.key < b.key ? 1 : -1;
  }).map(function (row) { return row.order; });
};
