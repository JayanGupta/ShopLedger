const test = require('node:test');
const assert = require('node:assert/strict');
const { createCart } = require('../public/js/cart.js');

test('cart keeps only integer quantities and submits IDs in catalog order', () => {
  const cart = createCart();
  cart.set(2, '3');
  cart.set(1, 1);
  const products = [{id:1, price:500}, {id:2, name:'Rice'}];
  assert.deepEqual(cart.items(products), [{id:1,qty:1},{id:2,qty:3}]);
  for (const invalid of [-1, '1.2', 'oops', Infinity, 0]) {
    cart.set(1, 2);
    assert.equal(cart.set(1, invalid), 0);
  }
  cart.clear();
  assert.deepEqual(cart.items(products), []);
});
