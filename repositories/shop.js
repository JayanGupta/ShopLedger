'use strict';
const rows = require('./records');
const { open } = require('./connection');

exports.version = function () {
  const db = open();
  const stamp = db.prepare('SELECT total_changes() AS local, data_version AS remote FROM pragma_data_version').get();
  return { db, ...stamp };
};

const original = Symbol('original');

exports.read = function (scope='all', id, db = open()) {
  const all = scope === 'all';
  const billing = scope === 'sale' || scope === 'cancel';
  const result = {
    ...db.prepare('SELECT next_order_id AS nextOrderId,next_settlement_id AS nextSettlementId FROM counters').get(),
    products: all || billing || scope === 'products' ? rows.products(db) : [],
    customers: all || billing || scope === 'customers' ? rows.customers(db) : [],
    orders: all || scope === 'orders' ? rows.orders(db,undefined,true) :
      ['invoice','cancel'].includes(scope) ? rows.orders(db,[id]) : [],
    settlements: all || scope === 'settlements' ? rows.settlements(db) :
      scope === 'customers' ? rows.settlements(db,25) : [],
    auditLog: all ? rows.events(db) : []
  };
  Object.defineProperty(result,original,{value:{
    orders:new Map(result.orders.map(o => [o.id,o.status])),
    payments:new Set(result.settlements.map(s => s.id)), count:result.auditLog.length
  }});
  return result;
};

exports.write = function (data, {requestId, actorId, db}) {
  if (!db.isTransaction) throw Error('A write requires a transaction');
  const before = data[original];
  const time = new Date().toISOString();
  let orderId = null, paymentId = null;
  for (const order of data.orders) {
    if (!before.orders.has(order.id)) rows.sale(db,order,time);
    else if (order.status === 'completed' && before.orders.get(order.id) === 'pending') {
      const result = db.prepare("UPDATE orders SET status='completed' WHERE id=? AND status='pending'").run(order.id);
      if (result.changes !== 1) throw Error('Pending order changed');
    }
    else if (order.status === 'cancelled' && before.orders.get(order.id) !== 'cancelled') rows.cancel(db,order,time,actorId);
    else continue;
    orderId = order.id;
  }
  for (const payment of data.settlements) {
    if (before.payments.has(payment.id)) continue;
    rows.settle(db,payment,time);
    paymentId = payment.id;
  }
  for (const event of data.auditLog.slice(0,data.auditLog.length-before.count).reverse())
    rows.audit(db,event,null,orderId,paymentId,requestId);
  db.prepare('UPDATE counters SET next_order_id=?,next_settlement_id=?').run(data.nextOrderId,data.nextSettlementId);
};
