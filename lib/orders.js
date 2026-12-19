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

  var items = order.items == null ? [] : order.items;
  if (!Array.isArray(db.products) || !Array.isArray(items)) {
    return { ok: false, error: 'Invalid inventory or order items' };
  }
  for (var i = 0; i < items.length; i++) {
    if (!items[i] || typeof items[i] !== 'object') {
      return { ok: false, error: 'Invalid order item entry' };
    }
  }

  // Return items to stock before marking cancelled so failures do not strand stock.
  inventory.release(db.products, items);

  // If billed to customer khata, reverse the debit on their credit account
  if (order.paymentMode === 'khata' && order.customerId) {
    ledger.reverseOrderDebit(db, order.customerId, order.total);
  }

  order.status = 'cancelled';
  order.cancelledAt = dates.today();
  order.cancelReason = typeof reason === 'string' && reason.trim()
    ? reason.replace(/[\r\n\x00-\x1f\x7f]/g, ' ').trim().slice(0, 200)
    : 'Cancelled by operator';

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

  var hasFrom = typeof opts.from === 'string' && opts.from.trim() !== '';
  var hasTo = typeof opts.to === 'string' && opts.to.trim() !== '';
  var fromKey = hasFrom ? dates.normalizeDateKey(opts.from) : '';
  var toKey = hasTo ? dates.normalizeDateKey(opts.to) : '';

  if ((hasFrom && !fromKey) || (hasTo && !toKey)) {
    return [];
  }

  var keyed = list.map(function (o) {
    return { order: o, key: dates.normalizeDateKey(o.date) };
  });

  if (fromKey) {
    keyed = keyed.filter(function (entry) {
      return entry.key !== '' && entry.key >= fromKey;
    });
  }

  if (toKey) {
    keyed = keyed.filter(function (entry) {
      return entry.key !== '' && entry.key <= toKey;
    });
  }

  // newest first
  return keyed.sort(function (a, b) {
    if (a.key === b.key) return (b.order.id || 0) - (a.order.id || 0);
    return a.key < b.key ? 1 : -1;
  }).map(function (entry) {
    return entry.order;
  });
};
