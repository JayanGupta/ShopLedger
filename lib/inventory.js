var config = require('../config');

function find(products, id) {
  for (var i = 0; i < products.length; i++) {
    if (products[i].id == id) return products[i];
  }
  return null;
}

exports.find = find;

// Vikram (2021-06): sellable stock excludes units held for wholesale quotes
function getSellableStock(product) {
  if (!product) return 0;
  var reserved = Number(product.reserved || 0);
  return Math.max(0, Number(product.stock || 0) - reserved);
}

exports.getSellableStock = getSellableStock;

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  var requested = Object.create(null);
  for (var i = 0; i < items.length; i++) {
    if (!items[i]) return { ok: false, msg: 'Invalid order item' };
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + items[i].id };

    var qty = Number(items[i].qty);
    if ((typeof items[i].qty !== 'number' && typeof items[i].qty !== 'string') ||
        !Number.isSafeInteger(qty) || qty <= 0) {
      return { ok: false, msg: 'Quantity must be a positive integer' };
    }
    var key = String(p.id);
    requested[key] = (requested[key] || 0) + qty;
    var sellable = getSellableStock(p);
    if (!Number.isFinite(sellable) || requested[key] > sellable) {
      return {
        ok: false,
        msg: p.name + ' is out of stock (' + sellable + ' sellable available)'
      };
    }
  }

  return { ok: true };
};
// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (p) {
      p.stock -= Number(items[i].qty);
    }
  }
};

// Restores physical stock deducted when the order was placed.
exports.release = function (products, items) {
  if (!Array.isArray(items)) return { ok: false, msg: 'Invalid order items' };

  var changes = [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    if (!item) return { ok: false, msg: 'Invalid order item' };
    var id = item.id != null ? item.id : item.productId;
    var p = id != null ? find(products, id) : null;
    var qty = Number(item.qty);
    if (!p || (typeof item.qty !== 'number' && typeof item.qty !== 'string') ||
        !Number.isSafeInteger(qty) || qty <= 0) {
      return { ok: false, msg: 'Cannot restore order item stock' };
    }
    changes.push({ product: p, qty: qty });
  }

  changes.forEach(function (change) {
    change.product.stock = Number(change.product.stock || 0) + change.qty;
  });
  return { ok: true };
};
exports.summarize = function (products) {
  var totalSkus = products.length;
  var outOfStockCount = 0;
  var lowStockCount = 0;
  var totalValuation = 0;

  for (var i = 0; i < products.length; i++) {
    var p = products[i];
    var sellable = getSellableStock(p);
    var reorder = p.reorderLevel || config.inventory.defaultReorderLevel;

    totalValuation += Number(p.stock || 0) * Number(p.price || 0);
    if (sellable === 0) {
      outOfStockCount++;
    } else if (sellable <= reorder) {
      lowStockCount++;
    }
  }

  return {
    totalSkus: totalSkus,
    outOfStockCount: outOfStockCount,
    lowStockCount: lowStockCount,
    totalValuation: Math.round(totalValuation * 100) / 100
  };
};
