var config = require('../config');

function find(products, id) {
  products = products || [];
  for (var i = 0; i < products.length; i++) {
    if (products[i].id == id) return products[i];
  }
  return null;
}

function numberOrZero(value) {
  var n = Number(value);
  return isFinite(n) ? n : 0;
}

exports.find = find;

// Vikram (2021-06): sellable stock excludes units held for wholesale quotes
function getSellableStock(product) {
  if (!product) return 0;
  var stock = Math.max(0, numberOrZero(product.stock));
  var reserved = Math.max(0, numberOrZero(product.reserved));
  return Math.max(0, stock - reserved);
}

exports.getSellableStock = getSellableStock;

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  var requested = [];
  var lineItems = items || [];

  for (var i = 0; i < lineItems.length; i++) {
    var item = lineItems[i] || {};
    var p = find(products, item.id);
    if (!p) return { ok: false, msg: 'Unknown product ' + item.id };

    var qty = Number(item.qty);
    if (!isFinite(qty) || qty <= 0 || Math.floor(qty) !== qty) {
      return { ok: false, msg: 'Invalid quantity for ' + p.name };
    }

    var request = null;
    for (var j = 0; j < requested.length; j++) {
      if (requested[j].product === p) {
        request = requested[j];
        break;
      }
    }
    if (!request) {
      request = { product: p, qty: 0 };
      requested.push(request);
    }
    request.qty += qty;
  }

  for (var k = 0; k < requested.length; k++) {
    var p = requested[k].product;
    var sellable = getSellableStock(p);
    if (requested[k].qty > sellable) {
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
  var check = exports.check(products, items);
  if (!check.ok) return check;

  for (var i = 0; i < (items || []).length; i++) {
    var p = find(products, items[i].id);
    p.stock = numberOrZero(p.stock) - Number(items[i].qty);
  }
  return { ok: true };
};

// Releases units held for quotes without changing physical stock.
exports.release = function (products, items) {
  for (var i = 0; i < (items || []).length; i++) {
    var item = items[i] || {};
    var productId = item.productId != null ? item.productId : item.id;
    var p = find(products, productId);
    if (!p) continue;
    var qty = Number(item.qty);
    if (!isFinite(qty) || qty <= 0) continue;
    p.reserved = Math.max(0, numberOrZero(p.reserved) - qty);
  }
};

// Restores physical stock for items from a cancelled order.
exports.restore = function (products, items) {
  for (var i = 0; i < (items || []).length; i++) {
    var item = items[i] || {};
    var productId = item.id != null ? item.id : item.productId;
    var p = find(products, productId);
    if (!p) continue;
    var qty = Number(item.qty);
    if (!isFinite(qty) || qty <= 0) continue;
    p.stock = numberOrZero(p.stock) + qty;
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

    totalValuation += numberOrZero(p.stock) * numberOrZero(p.price);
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
