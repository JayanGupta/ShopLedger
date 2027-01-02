var config = require('../config');
var money = require('./money');
var tax = require('./tax');

function find(products, id) {
  if (typeof id !== 'string' && typeof id !== 'number') return null;
  for (var i = 0; i < products.length; i++) {
    if (String(products[i].id) === String(id)) return products[i];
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

function validQuantity(qty) {
  if (typeof qty === 'string' && /^\d+$/.test(qty.trim())) qty = Number(qty);
  return Number.isSafeInteger(qty) && qty > 0;
}

// Preview and checkout both use catalog prices and the same tax snapshot.
exports.resolveCart = function (products, items) {
  if (!Array.isArray(items)) return { error: 'Expected a list of items' };
  var lines = [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    if (!item || !validQuantity(item.qty)) return { error: 'Quantity must be a positive integer' };
    var p = find(products, item.id);
    if (!p) return { error: 'Unknown product ID' };
    var price = money.parseAmount(p.price);
    if (!Number.isFinite(price) || price < 0) return { error: 'Invalid catalog price' };
    lines.push({
      id: p.id, sku: p.sku, name: p.name, hsn: p.hsn,
      gstRate: tax.getRateForItem(p), price: price, qty: Number(item.qty)
    });
  }
  return { items: lines };
};

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  if (!Array.isArray(items) || !items.length) return { ok: false, msg: 'Empty cart' };
  var requested = Object.create(null);
  for (var i = 0; i < items.length; i++) {
    if (!items[i] || !validQuantity(items[i].qty)) return { ok: false, msg: 'Invalid quantity' };
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product' };

    var sellable = getSellableStock(p);
    requested[p.id] = (requested[p.id] || 0) + Number(items[i].qty);
    if (!Number.isFinite(sellable) || requested[p.id] > sellable) {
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

// Releases held units back to inventory
exports.release = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) continue;
    p.stock = Number(p.stock) + Number(items[i].qty);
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
    var reorder = p.reorderLevel == null ? config.inventory.defaultReorderLevel : p.reorderLevel;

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
    totalValuation: money.round2(totalValuation)
  };
};
