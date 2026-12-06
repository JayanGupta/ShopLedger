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
  var status = String(order.status || 'completed').toLowerCase();
  if (status === 'cancelled') {
    return { ok: false, error: 'Order #' + order.id + ' is already cancelled' };
  }
  if (status !== 'pending' && status !== 'completed') {
    return { ok: false, error: 'Order #' + order.id + ' cannot be cancelled from status ' + status };
  }

  // Validate and restore all physical stock before changing order or ledger state.
  var restoreResult = inventory.restore(db.products, order.items || []);
  if (!restoreResult.ok) return restoreResult;

  order.status = 'cancelled';
  order.cancelledAt = dates.today();
  order.cancelReason = reason || 'Cancelled by operator';

  // If billed to customer khata, reverse the debit on their credit account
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

  if (opts.from) {
    var fromDate = dates.parse(opts.from);
    list = list.filter(function (o) {
      var orderDate = dates.parse(o.date);
      return !!fromDate && !!orderDate && orderDate.getTime() >= fromDate.getTime();
    });
  }

  if (opts.to) {
    var toDate = dates.parse(opts.to);
    list = list.filter(function (o) {
      var orderDate = dates.parse(o.date);
      return !!toDate && !!orderDate && orderDate.getTime() <= toDate.getTime();
    });
  }

  // newest first
  return list.sort(function (a, b) {
    var dateA = dates.parse(a.date);
    var dateB = dates.parse(b.date);
    var timeA = dateA ? dateA.getTime() : 0;
    var timeB = dateB ? dateB.getTime() : 0;
    return timeB - timeA;
  });
};
