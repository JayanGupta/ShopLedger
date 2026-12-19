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
    // Multiple lines for the same product share one sellable quantity.
    var qty = (requested.get(p.id) || 0) + Number(items[i].qty);
    requested.set(p.id, qty);
    if (qty > sellable) {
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

// Stage all changes so a bad line cannot leave part of the order restored.
exports.release = function (products, items) {
  if (!Array.isArray(products) || !Array.isArray(items) || !items.length) {
    return { ok: false, error: 'Missing inventory or order items' };
  }

  var restored = new Map();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    if (!item || (typeof item.id !== 'number' && typeof item.id !== 'string')) {
      return { ok: false, error: 'Invalid product ID on order line ' + (i + 1) };
    }
    var p = find(products, item.id);
    if (!p) return { ok: false, error: 'Unknown product ' + item.id };

    var qty = item.qty;
    if (typeof qty === 'string' && /^\d+$/.test(qty)) qty = Number(qty);
    var stock = restored.has(p) ? restored.get(p) : p.stock;
    if (typeof stock === 'string' && /^\d+$/.test(stock)) stock = Number(stock);
    if (!Number.isSafeInteger(qty) || qty <= 0 || !Number.isSafeInteger(stock) ||
        !Number.isSafeInteger(stock + qty)) {
      return { ok: false, error: 'Invalid stock or quantity for product ' + p.id };
    }
    restored.set(p, stock + qty);
  }

  restored.forEach(function (stock, product) {
    product.stock = stock;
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
