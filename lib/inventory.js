var config = require('../config');

function find(products, id) {
  for (var i = 0; i < products.length; i++) {
    if (products[i].id == id) return products[i];
  }
  return null;
}

exports.find = find;

// Resolve both previews and sales against current catalog prices and tax rates.
exports.resolveItems = function (products, input) {
  if (!Array.isArray(input)) return { error: 'Items must be an array' };
  var items = [];
  for (var i = 0; i < input.length; i++) {
    var line = input[i];
    if (!line || !['number', 'string'].includes(typeof line.id)) {
      return { error: 'Each item must include a product ID' };
    }
    var p = find(products, line.id);
    if (!p) return { error: 'Unknown product ID ' + line.id };
    var qty = typeof line.qty === 'string' ? Number(line.qty) : line.qty;
    if (!Number.isSafeInteger(qty) || qty < 1) {
      return { error: 'Quantity must be a positive whole number' };
    }
    var item = { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
    if (p.gstRate != null) item.gstRate = p.gstRate;
    items.push(item);
  }
  return { items: items };
};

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
    var quantity = (requested.get(p.id) || 0) + Number(items[i].qty);
    requested.set(p.id, quantity);
    if (quantity > sellable) {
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

// Restores the physical stock deducted by reserve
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
