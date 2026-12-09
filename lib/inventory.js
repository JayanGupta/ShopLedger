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
  var quantitiesByProduct = Object.create(null);

  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var p = find(products, item.id);
    if (!p) return { ok: false, msg: 'Unknown product ' + item.id };

    var quantity = Number(item.qty);
    if (!isFinite(quantity) || quantity <= 0 || Math.floor(quantity) !== quantity) {
      return { ok: false, msg: 'Invalid quantity for product ' + item.id };
    }

    var key = String(p.id);
    quantitiesByProduct[key] = (quantitiesByProduct[key] || 0) + quantity;
  }

  for (var productId in quantitiesByProduct) {
    if (!Object.prototype.hasOwnProperty.call(quantitiesByProduct, productId)) continue;
    var product = find(products, productId);
    if (!product) return { ok: false, msg: 'Unknown product ' + productId };

    var sellable = getSellableStock(product);
    if (quantitiesByProduct[productId] > sellable) {
      return {
        ok: false,
        msg: product.name + ' is out of stock (' + sellable + ' sellable available)'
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

// Restores committed order quantities to physical stock when an order is cancelled
exports.release = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var quantity = Number(item.qty);
    if (!isFinite(quantity) || quantity <= 0 || Math.floor(quantity) !== quantity) continue;

    var p = find(products, item.id);
    if (!p) continue;
    p.stock = Number(p.stock || 0) + quantity;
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
