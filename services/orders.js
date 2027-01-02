'use strict';
const connection = require('../repositories/connection');
const repository = require('../repositories/orders');
const invoice = require('../lib/invoice');

const shop = require('../repositories/shop');
const inventory = require('../lib/inventory');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');
const catalog = require('./catalog');
const operation = require('./operation');
const { ServiceError } = require('./errors');

exports.list = filters => repository.page(connection.open(), filters);
exports.find = id => repository.find(connection.open(), id);
exports.printInvoice = function (id) {
  const order = exports.find(id);
  return order ? invoice.render(order) : null;
};

exports.placeOrder = function (context) {
  return operation.execute(context, tx => {
    const data = shop.read('sale', null, tx.db);
    const body = context.body || {};
    const { items, code, totals } = catalog.quote(data.products, body, true);
    const paymentMode = typeof body.paymentMode === 'string' ? body.paymentMode.toLowerCase()
      : body.paymentMode == null ? 'cash' : '';
    const status = body.status ?? 'completed';
    if (!['cash', 'upi', 'khata'].includes(paymentMode) || !['completed', 'pending'].includes(status)
        || (body.customer != null && typeof body.customer !== 'string')) {
      throw new ServiceError('invalid', 'Invalid payment mode, status or customer name');
    }
    let customer = (body.customer || '').trim() || 'Walk-in';
    const customerId = inventory.positiveInteger(body.customerId);
    if (body.customerId != null) {
      const account = ledger.findCustomer(data, customerId);
      if (!account) throw new ServiceError('invalid', 'Unknown customer account');
      customer = account.name;
    }
    if (paymentMode === 'khata') {
      if (!customerId) throw new ServiceError('invalid', 'Select a registered Khata customer account for credit billing');
      const charge = ledger.chargeOrderToKhata(data, customerId, totals.total);
      if (!charge.ok) throw new ServiceError('conflict', charge.error, 'credit_rejected');
    }
    inventory.reserve(data.products, items);
    const order = orders.add(data, {
      customer, customerId, paymentMode, status, items, coupon: code, invoiceTotals: totals,
      subtotal: totals.subtotal, discount: totals.discount, tax: totals.tax, total: totals.total
    });
    operation.persist(tx, data, 'ORDER_CREATED', 'Order #' + order.id + ' (' + customer + ') ₹' + order.total.toFixed(2));
    return order;
  });
};

exports.completeOrder = function (id, context) {
  return operation.execute(context, tx => {
    const data = shop.read('invoice', id, tx.db);
    const order = orders.get(data,id);
    if (!order || order.status !== 'pending')
      throw new ServiceError('conflict','Only pending orders can be completed');
    order.status = 'completed';
    operation.persist(tx,data,'ORDER_COMPLETED','Order #' + order.id + ' dispatched');
    return order;
  });
};

exports.cancelOrder = function (id, context) {
  return operation.execute(context, tx => {
    const reason = context.body?.reason || 'Cancelled from order desk';
    if (typeof reason !== 'string') throw new ServiceError('invalid', 'Invalid cancellation reason');
    const data = shop.read('cancel', id, tx.db);
    const result = orders.cancel(data, id, reason);
    if (!result.ok) throw new ServiceError('invalid', result.error);
    operation.persist(tx, data, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
    return result.order;
  });
};
