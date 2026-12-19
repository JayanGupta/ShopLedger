const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
test('CURRENT BEHAVIOUR: final sellable jar is rejected', () => {
  assert.equal(inventory.check([{id:1,name:'Ghee',stock:1,reserved:0}],[{id:1,qty:1}]).ok,false);
});
test('CURRENT BEHAVIOUR: exact stock with reservation is rejected', () => {
  assert.equal(inventory.check([{id:1,name:'Chilli',stock:4,reserved:3}],[{id:1,qty:1}]).ok,false);
});
test('CURRENT BEHAVIOUR: duplicate lines bypass aggregate limit', () => {
  assert.equal(inventory.check([{id:1,name:'Rice',stock:5,reserved:1}],[{id:1,qty:3},{id:1,qty:2}]).ok,true);
});
test('CURRENT BEHAVIOUR: order cancellation does not restore physical stock', () => {
  const db={products:[{id:1,stock:1,reserved:0}],orders:[{id:1007,status:'pending',items:[{id:1,qty:2}]}]};
  assert.equal(orders.cancel(db,1007).ok,true);
  assert.equal(db.products[0].stock,1);
  assert.equal(db.orders[0].status,'cancelled');
});
test('CURRENT BEHAVIOUR: legacy productId reduces unrelated reservations', () => {
  const products=[{id:1,stock:4,reserved:3}];
  inventory.release(products,[{productId:1,qty:2}]);
  assert.deepEqual(products,[{id:1,stock:4,reserved:1}]);
});
