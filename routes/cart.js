var parseId = require('./id');
var inventory = require('../lib/inventory');

// Preview and checkout must bill the same quantities at catalog prices.
exports.resolveCart = function (products, lines, coupon) {
  if (typeof (coupon ?? '') !== 'string') return { error: 'Expected a coupon code' };
  if (!Array.isArray(lines)) return { error: 'Expected a list of items' };
  var items = [];
  for (var line of lines) {
    var id = line && parseId(line.id);
    if (!id) return { error: 'Invalid product ID' };
    var product = inventory.find(products, id);
    if (!product) return { error: 'Unknown product ID ' + line.id };

    var qty = line.qty;
    if (typeof qty === 'string' && /^\d+$/.test(qty.trim())) qty = Number(qty);
    if (!Number.isSafeInteger(qty) || qty < 1) {
      return { error: 'Quantity must be a positive whole number' };
    }
    items.push({
      id: product.id,
      sku: product.sku,
      name: product.name,
      hsn: product.hsn,
      price: product.price,
      qty: qty
    });
  }
  return { items: items };
};
