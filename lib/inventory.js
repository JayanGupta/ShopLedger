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

function positiveInteger(value) {
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

exports.positiveInteger = positiveInteger;

// Resolve every line against the catalog, ignoring client prices.
exports.resolveCart = function (products, body) {
  if (!Array.isArray(body.items) || !body.items.length) {
    return { kind: 'invalid', error: 'Pick at least one item to place an order' };
  }
  if (body.items.length > 250) return {kind:'invalid', error:'Maximum 250 lines per order'};
  if (body.coupon != null && typeof body.coupon !== 'string') {
    return { kind: 'invalid', error: 'Invalid coupon' };
  }
  const items = [];
  for (const line of body.items) {
    const id = positiveInteger(line && line.id);
    const qty = positiveInteger(line && line.qty);
    if (!qty) return { kind: 'invalid', error: 'Quantity must be a positive integer' };
    const p = id && find(products, id);
    if (!p) return { kind: 'invalid', error: 'Unknown product ID' };
    const item = { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
    if (typeof p.gstRate === 'number') item.gstRate = p.gstRate;
    items.push(item);
  }
  const stock = exports.check(products, items);
  return stock.ok ? { items } : { kind: 'conflict', error: stock.msg };
};

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  const demand = new Map();
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + items[i].id };

    var sellable = getSellableStock(p);
    const qty = positiveInteger(items[i].qty);
    if (!qty) return { ok: false, msg: 'Invalid quantity' };
    const required = (demand.get(p.id) || 0) + qty;
    demand.set(p.id, required);
    if (!Number.isSafeInteger(required) || !Number.isFinite(sellable) || required > sellable) {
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

// Returns committed order quantities to physical stock after cancellation
exports.release = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id || items[i].productId);
    if (!p) continue;
    p.stock = Number(p.stock || 0) + Number(items[i].qty);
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
