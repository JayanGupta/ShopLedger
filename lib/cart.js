const inventory = require('./inventory');
const coupons = require('./coupons');
const pricing = require('./pricing');

function positiveInteger(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function quote(products, body) {
  if (!Array.isArray(body.items) || !body.items.length) {
    return { error: 'Pick at least one item to place an order' };
  }
  if (body.coupon != null && typeof body.coupon !== 'string') {
    return { error: 'Invalid coupon code' };
  }
  const items = [];
  for (const raw of body.items) {
    const id = positiveInteger(raw?.id);
    const qty = positiveInteger(raw?.qty);
    if (!id || !qty) return { error: 'Product ID and quantity must be positive integers' };
    const product = inventory.find(products, id);
    if (!product) return { error: 'Unknown product ID ' + id };
    const { sku, name, hsn, price, gstRate } = product;
    items.push({ id, sku, name, hsn, price, qty, gstRate });
  }
  const code = coupons.normalizeCode(body.coupon);
  const couponStatus = coupons.validate(code, pricing.subtotal(items));
  const totals = pricing.computeTotals(items, couponStatus.valid ? code : '');
  return { items, code, couponStatus, totals };
}

module.exports = { quote, positiveInteger };
