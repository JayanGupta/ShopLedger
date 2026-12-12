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

exports.resolveOrderItems = function (products, items) {
  if (!Array.isArray(items)) return { error: 'Items must be a list' };
  var lines = [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var product = find(products, item.id);
    if (!product) return { error: 'Unknown product ID' };
    var qty = typeof item.qty === 'number' || typeof item.qty === 'string' ? Number(item.qty) : NaN;
    if (!Number.isSafeInteger(qty) || qty < 1) {
      return { error: 'Quantity must be a positive whole number' };
    }
    lines.push({
      id: product.id,
      sku: product.sku,
      name: product.name,
      hsn: product.hsn,
      price: product.price,
      qty: qty
    });
  }
  return { items: lines };
};

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  var requested = new Map();
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + items[i].id };

    var sellable = getSellableStock(p);
    var quantity = Number(items[i].qty);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return { ok: false, msg: 'Quantity must be a positive whole number' };
    }
    var total = (requested.get(p.id) || 0) + quantity;
    if (total > sellable) {
      return {
        ok: false,
        msg: p.name + ' has only ' + sellable + ' sellable units available'
      };
    }
    requested.set(p.id, total);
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
  if (!Array.isArray(items) || !items.length) {
    return { ok: false, error: 'Cannot restore stock because the order has no item lines' };
  }
  var restored = new Map();
  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var id = item.id == null ? item.productId : item.id;
    var p = find(products, id);
    if (!p || (item.productId != null && find(products, item.productId) !== p)) {
      return { ok: false, error: 'Cannot restore stock because an order line has a missing or conflicting product' };
    }
    var quantity = typeof item.qty === 'number' || typeof item.qty === 'string' ? Number(item.qty) : NaN;
    var stock = restored.has(p) ? restored.get(p) : Number(p.stock);
    if (!Number.isSafeInteger(quantity) || quantity < 1 ||
        !Number.isSafeInteger(stock) || stock < 0 || !Number.isSafeInteger(stock + quantity)) {
      return { ok: false, error: 'Cannot restore stock because an order line or stock count is invalid' };
    }
    restored.set(p, stock + quantity);
  }
  restored.forEach(function (stock, product) { product.stock = stock; });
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
