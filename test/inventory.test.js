const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const item = qty => ({id:1,sku:'A',name:'Rice',hsn:'1006',price:640,qty});
const available = (qty,stock=1,reserved=0) => inventory.check([{id:1,stock,reserved}],[item(qty)]).ok;
test('final unit', () => assert.equal(available(1),true));
test('reserved units', () => assert.equal(available(1,4,3),true));
test('reject excess', () => assert.equal(available(2),false));
test('zero quantity', () => assert.equal(available(0),false));
test('cancel pending sale', () => {
  const product = {id:1,stock:8,reserved:3};
  const order = {id:42,status:'pending',items:[item(2)]};
  const db = {products:[product],orders:[order]};
  const state = () => [product.stock,product.reserved];
  assert.deepEqual(state(),[8,3]);
  inventory.reserve(db.products,order.items);
  assert.deepEqual(state(),[6,3]);
  assert.equal(orders.cancel(db,42).ok,true);
  assert.deepEqual(state(),[8,3]);
  assert.equal(orders.cancel(db,42).ok,false);
  assert.deepEqual(state(),[8,3]);
});
test('duplicate lines cannot oversell', () => {
  assert.equal(inventory.check([{id:1,stock:3}], [item(2),item(2)]).ok,false);
});
