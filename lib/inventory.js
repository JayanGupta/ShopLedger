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

// Resolve repeated cart lines to their product and validate the whole batch
// before changing any stock. Historical orders may use productId instead of id.
function aggregate(products, items, historical) {
  if (!Array.isArray(products) || !Array.isArray(items)) {
    return { ok: false, msg: 'Invalid inventory or order items' };
  }
  var quantities = new Map();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    if (!item) return { ok: false, msg: 'Invalid order item' };
    var id = historical && item.id == null ? item.productId : item.id;
    var p = find(products, id);
    if (!p) return { ok: false, msg: 'Unknown product ' + id };
    if ((typeof item.qty !== 'number' && typeof item.qty !== 'string') ||
        (typeof item.qty === 'string' && !/^\d+$/.test(item.qty.trim()))) {
      return { ok: false, msg: 'Invalid quantity for ' + p.name };
    }
    var qty = Number(item.qty);
    var total = (quantities.get(p) || 0) + qty;
    if (!Number.isSafeInteger(qty) || qty <= 0 || !Number.isSafeInteger(total)) {
      return { ok: false, msg: 'Invalid quantity for ' + p.name };
    }
    quantities.set(p, total);
  }
  return { ok: true, quantities: quantities };
}

function validateReservation(products, items) {
  var batch = aggregate(products, items, false);
  if (!batch.ok) return batch;

  for (var entry of batch.quantities) {
    var p = entry[0], qty = entry[1];
    var stock = Number(p.stock), reserved = Number(p.reserved || 0);
    if (!Number.isSafeInteger(stock) || stock < 0 ||
        !Number.isSafeInteger(reserved) || reserved < 0) {
      return { ok: false, msg: 'Invalid stock for ' + p.name };
    }
    var sellable = getSellableStock(p);
    // The last sellable unit is available; wholesale holds remain protected.
    if (qty > sellable) {
      return { ok: false, msg: p.name + ' is out of stock (' + sellable + ' sellable available)' };
    }
  }
  return batch;
}

exports.check = function (products, items) {
  var batch = validateReservation(products, items);
  return batch.ok ? { ok: true } : batch;
};

// Deduct committed quantities from physical stock, not wholesale reservations.
exports.reserve = function (products, items) {
  var batch = validateReservation(products, items);
  if (!batch.ok) return batch;
  batch.quantities.forEach(function (qty, p) {
    p.stock = Number(p.stock) - qty;
  });
  return { ok: true };
};

// Cancellation reverses the physical deduction; reserved stock is unrelated.
exports.release = function (products, items) {
  var batch = aggregate(products, items, true);
  if (!batch.ok) return batch;
  for (var entry of batch.quantities) {
    var stock = Number(entry[0].stock);
    if (!Number.isSafeInteger(stock) || stock < 0 || !Number.isSafeInteger(stock + entry[1])) {
      return { ok: false, msg: 'Invalid stock for ' + entry[0].name };
    }
  }
  batch.quantities.forEach(function (qty, p) {
    p.stock = Number(p.stock) + qty;
  });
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
