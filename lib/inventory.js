var config = require('../config');

function find(products, id) {
  if (!Array.isArray(products) || id == null) return null;
  for (var i = 0; i < products.length; i++) {
    if (products[i] && products[i].id != null && products[i].id == id) return products[i];
  }
  return null;
}

exports.find = find;

function isNumeric(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isFinite(Number(value));
}

// Vikram (2021-06): sellable stock excludes units held for wholesale quotes
function getSellableStock(product) {
  if (!product) return 0;
  if (!isNumeric(product.stock) || (product.reserved != null && !isNumeric(product.reserved))) return 0;
  var stock = Number(product.stock);
  var reserved = Number(product.reserved || 0);
  if (!Number.isFinite(stock) || !Number.isFinite(reserved) || stock < 0 || reserved < 0) return 0;
  return Math.max(0, stock - reserved);
}

exports.getSellableStock = getSellableStock;

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  if (!Array.isArray(items)) return { ok: false, msg: 'Invalid order items' };
  var requested = new Map();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var p = find(products, item && item.id);
    if (!p) return { ok: false, msg: 'Unknown product ' + (item && item.id) };

    var qty = Number(item.qty);
    if (!isNumeric(item.qty) || !Number.isSafeInteger(qty) || qty < 1) {
      return { ok: false, msg: 'Invalid quantity for ' + p.name };
    }
    var total = (requested.get(p) || 0) + qty;
    requested.set(p, total);
    var sellable = getSellableStock(p);
    if (total > sellable) {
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

// Restore sold physical stock; wholesale reservations remain held.
exports.release = function (products, items) {
  if (!Array.isArray(items)) return { ok: false, error: 'Invalid order items' };
  var restores = [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var id = item && (item.id != null ? item.id : item.productId);
    var p = find(products, id);
    if (!p) return { ok: false, error: 'Unknown product ' + id };
    var qty = Number(item.qty);
    var stock = Number(p.stock);
    if (!isNumeric(item.qty) || !Number.isSafeInteger(qty) || qty < 1 ||
        !isNumeric(p.stock) || stock < 0 ||
        (p.reserved != null && (!isNumeric(p.reserved) || Number(p.reserved) < 0))) {
      return { ok: false, error: 'Invalid stock or quantity for ' + p.name };
    }
    restores.push({ product: p, qty: qty });
  }
  for (var j = 0; j < restores.length; j++) {
    restores[j].product.stock = Number(restores[j].product.stock) + restores[j].qty;
  }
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
