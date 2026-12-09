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

function planStockChange(products, items, restoring) {
  if (!Array.isArray(items)) return { ok: false, msg: 'Invalid order lines' };
  var stockByProduct = new Map();

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var amount = item && item.qty;
    var qty = typeof amount === 'number' || typeof amount === 'string' ? Number(amount) : NaN;
    if (!Number.isSafeInteger(qty) || qty <= 0) {
      return { ok: false, msg: 'Quantity must be a positive whole number' };
    }

    var id = item.id ?? item.productId;
    var product = find(products, id);
    if (!product) return { ok: false, msg: 'Unknown product ' + id };
    if (item.id != null && item.productId != null && find(products, item.productId) !== product) {
      return { ok: false, msg: 'Conflicting product identifiers: ' + item.id + ' and ' + item.productId };
    }

    if (!restoring) {
      var sellable = getSellableStock(stockByProduct.get(product) ?? product);
      if (!Number.isFinite(sellable)) return { ok: false, msg: 'Invalid stock for product ' + id };
      if (qty > sellable) {
        return {
          ok: false,
          msg: product.name + ' is out of stock (' + sellable + ' sellable available)'
        };
      }
    }

    var stock = Number((stockByProduct.get(product) ?? product).stock);
    var nextStock = restoring ? stock + qty : stock - qty;
    if (!Number.isSafeInteger(nextStock) || nextStock < 0) {
      return { ok: false, msg: 'Invalid stock for product ' + id };
    }
    stockByProduct.set(product, { stock: nextStock, reserved: product.reserved });
  }

  return { ok: true, stockByProduct: stockByProduct };
}

function applyStockChange(plan) {
  if (!plan.ok) return plan;
  plan.stockByProduct.forEach(function (next, product) {
    product.stock = next.stock;
  });
  return { ok: true };
}

exports.check = function (products, items) {
  var plan = planStockChange(products, items, false);
  return plan.ok ? { ok: true } : plan;
};

// Deduct committed quantities from physical stock.
exports.reserve = function (products, items) {
  return applyStockChange(planStockChange(products, items, false));
};

// Restore physical stock without touching wholesale reservations.
exports.release = function (products, items) {
  return applyStockChange(planStockChange(products, items, true));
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
