'use strict';
// Compatibility for maintenance scripts using the original database entry point.
const connection = require('../repositories/connection');
const shop = require('../repositories/shop');
module.exports = {
  ...connection,
  read: shop.read,
  write(data) {
    const db = connection.open();
    if (!db.isTransaction) throw Error('A write requires a transaction');
    const identity = require('./access').current();
    const actorId = require('../repositories/records').user(db, identity.name, identity.role);
    shop.write(data, { db, actorId });
  },
  page: (...args) => require('../repositories/orders').page(connection.open(), ...args),
  dashboard: require('../services/reports').dashboard
};
