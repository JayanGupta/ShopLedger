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
  var requested = new Map();
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + items[i].id };

    var sellable = getSellableStock(p);
    var qty = Number(items[i].qty);
    var total = (requested.get(p.id) || 0) + qty;
    requested.set(p.id, total);
    if (!Number.isSafeInteger(qty) || qty < 1 || total > sellable) {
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

// Undo the physical deduction without touching wholesale reservations.
exports.release = function (products, items) {
  // Validate every line before changing stock so a partial reversal cannot be saved.
  if (!Array.isArray(items) || !items.length) return false;
  var restored = new Map();
  for (var item of items) {
    if (!item || !['number', 'string'].includes(typeof item.qty)) return false;
    var product = find(products, item.id ?? item.productId);
    var qty = Number(item.qty);
    if (!product || !Number.isSafeInteger(qty) || qty < 1) return false;
    var stock = (restored.get(product) ?? Number(product.stock)) + qty;
    if (!Number.isSafeInteger(stock)) return false;
    restored.set(product, stock);
  }
  for (var [p, count] of restored) p.stock = count;
  return true;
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
