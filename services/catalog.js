'use strict';
const shop = require('../repositories/shop');
const inventory = require('../lib/inventory');
const tax = require('../lib/tax');
const coupons = require('../lib/coupons');
const pricing = require('../lib/pricing');
const { ServiceError } = require('./errors');

exports.listProducts = function ({category, search = ''}) {
  const db = shop.read('products');
  search = search.toLowerCase().trim();

  let list = (db.products || []).map(function (p) {
    return {
      id: p.id,
      sku: p.sku || ('SKU-' + p.id),
      name: p.name,
      category: p.category || 'General',
      unit: p.unit || 'unit',
      hsn: p.hsn || '',
      gstPercent: tax.getSlabPercent(p),
      price: p.price,
      stock: p.stock,
      reserved: p.reserved || 0,
      sellable: inventory.getSellableStock(p),
      reorderLevel: p.reorderLevel || 10
    };
  });

  if (category && category !== 'all') {
    list = list.filter(function (p) {
      return p.category.toLowerCase() === category.toLowerCase();
    });
  }

  if (search) {
    list = list.filter(function (p) {
      return p.name.toLowerCase().indexOf(search) !== -1 ||
        p.sku.toLowerCase().indexOf(search) !== -1 ||
        p.hsn.indexOf(search) !== -1;
    });
  }

  return list;
};

exports.listCoupons = coupons.listActive;

// Preview shows the price without an invalid coupon. Checkout rejects it.
exports.quote = function (products, body, checkout = false) {
  const cart = inventory.resolveCart(products, body);
  if (cart.error) throw new ServiceError(cart.kind, cart.error, cart.kind === 'conflict' ? 'stock_conflict' : 'invalid_cart');
  const code = coupons.normalizeCode(body.coupon);
  const couponStatus = coupons.validate(code, pricing.subtotal(cart.items));
  if (checkout && !couponStatus.valid) throw new ServiceError('invalid', couponStatus.error);
  const totals = pricing.computeTotals(cart.items, couponStatus.valid ? code : '');
  return { items: cart.items, code, totals, couponStatus };
};

exports.preview = function (body) {
  const { totals, couponStatus } = exports.quote(shop.read('products').products, body);
  return { totals, couponStatus };
};
