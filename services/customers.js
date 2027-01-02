'use strict';
const shop = require('../repositories/shop');
const ledger = require('../lib/ledger');

const operation = require('./operation');
const { ServiceError } = require('./errors');

exports.list = function () {
  const data = shop.read('customers');
  return { customers: ledger.listCustomers(data), settlements: data.settlements.slice(0,25) };
};

exports.recordSettlement = function (id, context) {
  return operation.execute(context, tx => {
    const body = context.body || {};
    if ((body.mode != null && !['upi', 'cash', 'neft'].includes(body.mode)) ||
        (body.note != null && typeof body.note !== 'string')) {
      throw new ServiceError('invalid', 'Invalid settlement mode or note');
    }
    const data = shop.read('customers', null, tx.db);
    const result = ledger.recordSettlement(data, id, body.amount, body.mode || 'upi', body.note || '');
    if (!result.ok) throw new ServiceError('invalid', result.error);
    operation.persist(tx, data, 'KHATA_SETTLEMENT',
      result.customer.name + ' settled ₹' + result.settlement.amount + ' via ' + result.settlement.mode.toUpperCase());
    return result;
  });
};
