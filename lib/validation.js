var PAYMENT_MODES = ['cash', 'upi', 'khata'];
var ORDER_STATUSES = ['completed', 'pending'];
var SETTLEMENT_MODES = ['cash', 'upi', 'neft'];

function validPositiveInteger(value) {
  return (typeof value === 'number' || (typeof value === 'string' && /^\\d+$/.test(value))) &&
    Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

exports.order = function (body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Request body must be an object';
  if (!Array.isArray(body.items) || body.items.length === 0) return 'Pick at least one item to place an order';
  if (body.items.length > 100) return 'An order cannot contain more than 100 line items';

  var seen = {};
  for (var i = 0; i < body.items.length; i++) {
    var item = body.items[i];
    if (!item || typeof item !== 'object' || !validPositiveInteger(item.id)) {
      return 'Each order item must have a valid product ID';
    }
    if (seen[String(item.id)]) return 'An order cannot contain duplicate product IDs';
    seen[String(item.id)] = true;
    if (!Number.isSafeInteger(Number(item.qty)) || Number(item.qty) < 1 || Number(item.qty) > 100000) {
      return 'Each item quantity must be a whole number between 1 and 100000';
    }
  }

  if (body.paymentMode !== undefined &&
      (typeof body.paymentMode !== 'string' || PAYMENT_MODES.indexOf(body.paymentMode.toLowerCase()) === -1)) {
    return 'Payment mode must be cash, upi, or khata';
  }
  if (body.status !== undefined &&
      (typeof body.status !== 'string' || ORDER_STATUSES.indexOf(body.status) === -1)) {
    return 'Order status must be completed or pending';
  }
  if (body.customerId !== undefined && body.customerId !== null && body.customerId !== '' &&
      !validPositiveInteger(body.customerId)) {
    return 'Customer ID must be a positive whole number';
  }
  if (body.customer !== undefined && (typeof body.customer !== 'string' || body.customer.length > 120)) {
    return 'Customer name must be a string of at most 120 characters';
  }
  if (body.coupon !== undefined && (typeof body.coupon !== 'string' || body.coupon.length > 64)) {
    return 'Coupon code must be a string of at most 64 characters';
  }
  return null;
};

exports.settlement = function (body, customerId) {
  if (!validPositiveInteger(customerId)) return 'Customer ID must be a positive whole number';
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Request body must be an object';
  if ((typeof body.amount !== 'number' && typeof body.amount !== 'string') ||
      body.amount === '' || !isFinite(Number(body.amount)) || Number(body.amount) <= 0 || Number(body.amount) > 1000000000) {
    return 'Settlement amount must be a positive number no greater than 1000000000';
  }
  if (body.mode !== undefined &&
      (typeof body.mode !== 'string' || SETTLEMENT_MODES.indexOf(body.mode.toLowerCase()) === -1)) {
    return 'Settlement mode must be cash, upi, or neft';
  }
  if (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 500)) {
    return 'Settlement note must be a string of at most 500 characters';
  }
  return null;
};