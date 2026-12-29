'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf } = require('./helpers');

function addProduct(harness, product) {
  harness.businessStore.data.products.push(Object.assign({
    category: 'Characterization', unit: 'unit', stock: 50, reserved: 0, reorderLevel: 1
  }, product));
}

test('CHAR-PRICE-01: preview applies multiple configured HSN GST slabs and splits CGST/SGST', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  addProduct(harness, { id: 2, sku: 'CHAR-GHEE', name: 'Characterization Ghee', hsn: '0405', price: 200 });
  addProduct(harness, { id: 3, sku: 'CHAR-TEA', name: 'Characterization Tea', hsn: '0902', price: 300 });
  const response = await postWithCsrf(api, '/api/pricing/preview', {
    items: [{ id: 1, qty: 1 }, { id: 2, qty: 1 }, { id: 3, qty: 1 }]
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).totals).toMatchObject({
    subtotal: 600, discount: 0, tax: 83, cgst: 41.5, sgst: 41.5, total: 683
  });
});

test('CHAR-PRICE-02: SAVE10 gives ten percent at the minimum purchase boundary', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  harness.businessStore.data.products[0].price = 500;
  const response = await postWithCsrf(api, '/api/pricing/preview', {
    items: [{ id: 1, qty: 1 }], coupon: 'SAVE10'
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).totals).toMatchObject({ subtotal: 500, discount: 50, tax: 22.5, total: 472.5 });
});

test('CHAR-PRICE-03: SAVE10 below minimum is reported invalid and produces no discount', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  harness.businessStore.data.products[0].price = 499;
  const response = await postWithCsrf(api, '/api/pricing/preview', {
    items: [{ id: 1, qty: 1 }], coupon: 'SAVE10'
  });
  const result = await response.json();
  expect(result.couponStatus.valid).toBe(false);
  expect(result.totals.discount).toBe(0);
  expect(result.totals.total).toBe(523.95);
});

test('CHAR-PRICE-04: SAVE10 applies the ₹150 cap to a ₹2,240 subtotal', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  harness.businessStore.data.products[0].price = 2240;
  const response = await postWithCsrf(api, '/api/pricing/preview', {
    items: [{ id: 1, qty: 1 }], coupon: 'SAVE10'
  });
  expect((await response.json()).totals).toMatchObject({ subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('CHAR-PRICE-05: invalid coupon returns an invalid status and calculates without discount', async ({ signInAs, api }) => {
  await signInAs('Cashier');
  const response = await postWithCsrf(api, '/api/pricing/preview', {
    items: [{ id: 1, qty: 1 }], coupon: 'NO-SUCH-COUPON'
  });
  const result = await response.json();
  expect(result.couponStatus.valid).toBe(false);
  expect(result.totals.discount).toBe(0);
  expect(result.totals.total).toBe(105);
});

test('CHAR-PRICE-06: coupon listing includes configured active offers', async ({ signInAs, api }) => {
  await signInAs('Customer');
  const response = await api.get('/api/coupons');
  expect(response.status()).toBe(200);
  const codes = (await response.json()).map(coupon => coupon.code);
  expect(codes).toEqual(expect.arrayContaining(['SAVE10', 'FLAT50', 'WELCOME', 'WHOLESALE15']));
});
