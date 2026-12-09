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

exports.parseQuantity = function (value) {
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
};

// Build the complete stock update before applying it to any product.
function planStockChange(products, items, direction) {
  if (!Array.isArray(items)) return { ok: false, msg: 'Invalid order items' };
  var quantities = new Map();
  for (const item of items) {
    var id = item && (item.id ?? item.productId);
    const product = find(products, id);
    if (!product) return { ok: false, msg: 'Unknown product ' + id };
    if (item.id != null && item.productId != null && find(products, item.productId) !== product) {
      return { ok: false, msg: 'Conflicting product IDs for ' + product.name };
    }
    const quantity = exports.parseQuantity(item.qty);
    var requested = (quantities.get(product) || 0) + quantity;
    if (quantity === null || !Number.isSafeInteger(requested)) {
      return { ok: false, msg: 'Invalid quantity for ' + product.name };
    }
    quantities.set(product, requested);
  }

  var changes = [];
  for (const [product, quantity] of quantities) {
    var stock = Number(product.stock);
    var reserved = Number(product.reserved ?? 0);
    var nextStock = stock + direction * quantity;
    if (!Number.isSafeInteger(stock) || stock < 0 || !Number.isSafeInteger(reserved) || reserved < 0) {
      return { ok: false, msg: 'Invalid stock for ' + product.name };
    }
    var sellable = getSellableStock(product);
    if (direction < 0 && quantity > sellable) {
      return { ok: false, msg: product.name + ' is out of stock (' + sellable + ' sellable available)' };
    }
    if (!Number.isSafeInteger(nextStock)) {
      return { ok: false, msg: 'Invalid resulting stock for ' + product.name };
    }
    changes.push({ product: product, stock: nextStock });
  }
  return { ok: true, changes: changes };
}

function applyStockChange(plan) {
  if (!plan.ok) return plan;
  for (var change of plan.changes) {
    change.product.stock = change.stock;
  }
  return { ok: true };
}

exports.check = function (products, items) {
  var plan = planStockChange(products, items, -1);
  return plan.ok ? { ok: true } : plan;
};

// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  return applyStockChange(planStockChange(products, items, -1));
};

exports.restoreOrderStock = function (products, items) {
  return applyStockChange(planStockChange(products, items, 1));
};

// Releases wholesale quote holds without changing physical stock.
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
