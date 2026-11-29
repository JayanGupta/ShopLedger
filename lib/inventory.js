var config = require('../config');

function find(products, id) {
  for (var i = 0; i < products.length; i++) {
    if (products[i].id == id) return products[i];
  }
  return null;
}

exports.find = find;

function itemProductId(item) {
  return item.productId != null ? item.productId : item.id;
}

function productForItem(products, item) {
  var id = itemProductId(item);
  var product = find(products, id);
  if (!product) throw new Error('Unknown product ' + id);
  return product;
}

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
  items = items || [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var id = itemProductId(item);
    var p = find(products, id);
    if (!p) return { ok: false, msg: 'Unknown product ' + id };

    var qty = Number(item.qty);
    if (!isFinite(qty) || qty <= 0) {
      return { ok: false, msg: 'Quantity for ' + p.name + ' must be greater than zero' };
    }
    var key = String(p.id);
    requested[key] = (requested[key] || 0) + qty;
    var sellable = getSellableStock(p);
    if (requested[key] > sellable) {
      return { ok: false, msg: p.name + ' is out of stock (' + sellable + ' sellable available)' };
    }
  }
  return { ok: true };
};

// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  var result = exports.check(products, items);
  if (!result.ok) throw new Error(result.msg);
  for (var i = 0; i < items.length; i++) {
    var p = productForItem(products, items[i]);
    p.stock -= Number(items[i].qty);
  }
};

// Releases held units back to inventory
exports.release = function (products, items) {
  items = items || [];
  var resolved = [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var qty = Number(item.qty);
    if (!isFinite(qty) || qty <= 0) throw new Error('Quantity to release must be greater than zero');
    resolved.push({ product: productForItem(products, item), qty: qty });
  }
  for (var j = 0; j < resolved.length; j++) {
    resolved[j].product.stock = Number(resolved[j].product.stock || 0) + resolved[j].qty;
  }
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
