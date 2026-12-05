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
  // Track remaining sellable units so duplicate lines for the same product
  // are validated together instead of each line passing on its own.
  var remaining = {};

  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + items[i].id };

    var key = String(p.id);
    if (remaining[key] == null) remaining[key] = getSellableStock(p);

    var rawQty = items[i].qty;
    var qty = typeof rawQty === 'string' ? Number(rawQty) : rawQty;
    // A sale must move at least one unit. Zero, negative and non-numeric
    // quantities are rejected: a negative qty would pass the stock check and
    // then increase stock in reserve().
    if (typeof qty !== 'number' || !isFinite(qty) || qty <= 0) {
      return { ok: false, msg: 'Invalid quantity for ' + p.name };
    }
    // Sell up to and including the full sellable quantity; only reject when
    // the request exceeds it (qty === sellable is a valid sale of the last unit).
    if (qty > remaining[key]) {
      return {
        ok: false,
        msg: p.name + ' is out of stock (' + remaining[key] + ' sellable available)'
      };
    }
    remaining[key] -= qty;
  }
  return { ok: true };
};

// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    var qty = Number(items[i].qty);
    // Guard here as well as in check(): a non-positive qty would add stock.
    if (p && isFinite(qty) && qty > 0) {
      p.stock -= qty;
    }
  }
};

// Releases committed order units back to physical stock (undoes reserve()).
// Order line items are keyed by `id`; reserve() deducted from `stock`, so
// cancellation must add the same quantity back to `stock` (not `reserved`).
exports.release = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) continue;
    p.stock = Number(p.stock || 0) + (Number(items[i].qty) || 0);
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
