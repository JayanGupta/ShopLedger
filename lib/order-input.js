var inventory = require('./inventory');

function parseQuantity(value) {
  if (typeof value === 'string') {
    value = value.trim();
    if (!/^\d+$/.test(value)) return null;
  } else if (typeof value !== 'number') {
    return null;
  }

  var quantity = Number(value);
  if (!isFinite(quantity) || quantity <= 0 || Math.floor(quantity) !== quantity) return null;
  return quantity;
}

exports.parseQuantity = parseQuantity;

exports.validate = function (products, body) {
  var payload = body || {};
  var status = Object.prototype.hasOwnProperty.call(payload, 'status') ? payload.status : 'completed';
  if (status !== 'pending' && status !== 'completed') {
    return { ok: false, error: 'Order status must be pending or completed' };
  }

  if (!Array.isArray(payload.items) || !payload.items.length) {
    return { ok: false, error: 'Pick at least one item to place an order' };
  }

  var items = [];
  for (var i = 0; i < payload.items.length; i++) {
    var rawItem = payload.items[i] || {};
    var quantity = parseQuantity(rawItem.qty);
    if (quantity == null) {
      return { ok: false, error: 'Quantity for product ID ' + rawItem.id + ' must be a positive integer' };
    }

    var product = inventory.find(products, rawItem.id);
    if (!product) {
      return { ok: false, error: 'Unknown product ID ' + rawItem.id };
    }

    items.push({
      id: product.id,
      sku: product.sku,
      name: product.name,
      hsn: product.hsn,
      price: product.price,
      qty: quantity
    });
  }

  return { ok: true, status: status, items: items };
};
