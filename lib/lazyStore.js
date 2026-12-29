'use strict';

function getStore() {
  return require('./store');
}

exports.read = function () {
  var store = getStore();
  return store.read.apply(store, arguments);
};

exports.write = function () {
  var store = getStore();
  return store.write.apply(store, arguments);
};

exports.appendAudit = function () {
  var store = getStore();
  return store.appendAudit.apply(store, arguments);
};
