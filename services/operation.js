'use strict';
const { createHash, randomUUID } = require('node:crypto');
const operations = require('../repositories/operations');
const shop = require('../repositories/shop');
const { ServiceError } = require('./errors');

exports.execute = function ({ identity, requestId, token, path, body, success }, work) {
  if (!token && process.env.NODE_ENV === 'production') {
    throw new ServiceError('invalid', 'Idempotency-Key is required for financial writes');
  }
  if (token && !/^[a-zA-Z0-9_-]{1,128}$/.test(token)) {
    throw new ServiceError('invalid', 'Invalid operation key');
  }
  // Keep the original fingerprint format so keys issued before this refactor still replay.
  const digest = token && createHash('sha256').update(JSON.stringify([path, body])).digest('hex');
  return operations.transaction(identity, requestId || token || randomUUID(), tx => {
    const prior = token && operations.find(tx, token);
    if (prior) {
      if (prior.request_digest !== digest) throw new ServiceError('conflict', 'Operation key already used');
      return { status: prior.response_status, value: JSON.parse(prior.response) };
    }
    const value = work(tx);
    if (!value || value.then) throw new TypeError('Expected a synchronous operation result');
    if (token) operations.save(tx, token, digest, success, value);
    return { status: success, value };
  });
};

exports.receipt = function(identity,token) {
  if (!token || !/^[a-zA-Z0-9_-]{1,128}$/.test(token))
    throw new ServiceError('invalid','Invalid operation key');
  const row = operations.receipt(identity.name,token);
  return row ? {saved:true,orderId:row.order_id,settlementId:row.settlement_id} : {saved:false};
};

exports.persist = function (tx, data, action, details) {
  data.auditLog.unshift({ actor: tx.identity.name, ts: new Date().toISOString(), action, details });
  shop.write(data, tx);
};
