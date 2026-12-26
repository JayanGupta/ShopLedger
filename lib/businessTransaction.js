'use strict';

var activeStores = new WeakSet();

// Stage mutations on a detached snapshot and serialize transactions per
// adapter within this process. Callbacks must remain synchronous.
exports.run = function (store, operation) {
  if (!store || typeof store.read !== 'function' || typeof store.write !== 'function') {
    throw new TypeError('A readable and writable store is required');
  }
  if (activeStores.has(store)) throw new Error('A business transaction is already active for this store');

  activeStores.add(store);
  try {
    var candidate = structuredClone(store.read());
    var outcome = operation(candidate);
    if (outcome && typeof outcome.then === 'function') {
      throw new TypeError('Business transaction callbacks must be synchronous');
    }
    if (!outcome || outcome.commit !== true) return outcome;
    store.write(candidate);
    return outcome;
  } finally {
    activeStores.delete(store);
  }
};
