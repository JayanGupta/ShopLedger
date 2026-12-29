'use strict';

async function csrfToken(api) {
  const response = await api.get('/auth/csrf');
  if (response.status() !== 200) throw new Error('Expected authenticated CSRF endpoint to return 200');
  return (await response.json()).csrfToken;
}

async function postWithCsrf(api, path, data, token, extraHeaders) {
  token = token || await csrfToken(api);
  return api.post(path, {
    data,
    headers: Object.assign({ 'x-csrf-token': token }, extraHeaders || {})
  });
}

function productOrder(qty, options) {
  options = options || {};
  return {
    items: options.items || [{ id: 1, qty }],
    customerId: options.customerId,
    paymentMode: options.paymentMode || 'cash',
    status: options.status,
    coupon: options.coupon || ''
  };
}

module.exports = { csrfToken, postWithCsrf, productOrder };
