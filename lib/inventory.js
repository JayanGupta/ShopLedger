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

function units(value) {
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 ? value : NaN;
}

// Stage by product so repeated lines share one balance and a bad line changes nothing.
function stockChange(products, items, operation) {
  if (!Array.isArray(items) || !items.length || !Array.isArray(products)) {
    return { ok: false, msg: 'Missing products or order items' };
  }
  var pending = new Map();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var id = item && (item.id ?? item.productId);
    if (typeof id !== 'number' && typeof id !== 'string') {
      return { ok: false, msg: 'Invalid product ID' };
    }
    var p = find(products, id);
    if (!p) return { ok: false, msg: 'Unknown product ' + id };
    var qty = units(item.qty);
    if (!qty) return { ok: false, msg: 'Invalid quantity for ' + p.name };

    var stock = pending.get(p) ?? units(p.stock);
    var reserved = units(p.reserved ?? 0);
    var next = operation === 'release' ? stock + qty : stock - qty;
    if (!Number.isSafeInteger(next) || !Number.isSafeInteger(reserved)) {
      return { ok: false, msg: 'Invalid stock for ' + p.name };
    }
    if (operation !== 'release' && next < reserved) {
      return {
        ok: false,
        msg: p.name + ' is out of stock (' + getSellableStock(p) + ' sellable available)'
      };
    }
    pending.set(p, next);
  }
  if (operation !== 'check') {
    pending.forEach(function (stock, product) { product.stock = stock; });
  }
  return { ok: true };
}

exports.check = function (products, items) {
  return stockChange(products, items, 'check');
};

// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  return stockChange(products, items, 'reserve');
};

// Reverse the physical deduction. Wholesale reservations are independent.
exports.release = function (products, items) {
  return stockChange(products, items, 'release');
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
