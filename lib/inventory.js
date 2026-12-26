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

function aggregateItems(items) {
  var aggregate = [];
  for (var i = 0; i < items.length; i++) {
    var existing = null;
    for (var j = 0; j < aggregate.length; j++) {
      if (aggregate[j].id == items[i].id) {
        existing = aggregate[j];
        break;
      }
    }
    if (existing) {
      existing.qty += Number(items[i].qty);
    } else {
      aggregate.push({ id: items[i].id, qty: Number(items[i].qty) });
    }
  }
  return aggregate;
}

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  var aggregate = aggregateItems(items);
  for (var i = 0; i < aggregate.length; i++) {
    var p = find(products, aggregate[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + aggregate[i].id };

    var sellable = getSellableStock(p);
    if (aggregate[i].qty > sellable) {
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
  var aggregate = aggregateItems(items);
  for (var i = 0; i < aggregate.length; i++) {
    var p = find(products, aggregate[i].id);
    if (p) {
      p.stock -= aggregate[i].qty;
    }
  }
};

// Restores physical stock for a successfully cancelled order.
exports.restore = function (products, items) {
  var aggregate = aggregateItems(items || []);
  var matches = [];
  for (var i = 0; i < aggregate.length; i++) {
    var p = find(products, aggregate[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + aggregate[i].id };
    matches.push(p);
  }

  for (var j = 0; j < aggregate.length; j++) {
    matches[j].stock = Number(matches[j].stock || 0) + aggregate[j].qty;
  }
  return { ok: true };
};

// Releases held units back to inventory
exports.release = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].productId);
    if (!p) continue;
    p.reserved = Math.max(0, (p.reserved || 0) - Number(items[i].qty));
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
