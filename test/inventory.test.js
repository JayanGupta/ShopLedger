const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');

const ghee = { id: 1, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 };
const chilli = { id: 2, sku: 'SPC-001', name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 };
const rice = { id: 3, sku: 'RICE', name: 'Rice', stock: 10, reserved: 2 };

test('sellable excludes reservations and floors at zero', () => {
  assert.equal(inventory.getSellableStock(ghee), 1);
  assert.equal(inventory.getSellableStock(chilli), 1);
  assert.equal(inventory.getSellableStock(rice), 8);
  assert.equal(inventory.getSellableStock({ stock: 1, reserved: 2 }), 0);
});

function rejected(product) {
  return {
    ok: false,
    msg: product.name + ' is out of stock (' + inventory.getSellableStock(product) + ' sellable available)'
  };
}

for (const product of [ghee, chilli, rice]) {
  test('sells exact stock for ' + product.sku, () => {
    const items = [{ id: product.id, qty: inventory.getSellableStock(product) }];
    const products = [{ ...product }];
    assert.deepEqual(inventory.check(products, items), { ok: true });
    inventory.reserve(products, items);
    assert.deepEqual(products, [{ ...product, stock: product.reserved }]);
    assert.equal(inventory.getSellableStock(products[0]), 0);
  });
}

test('partial sale deducts physical units only', () => {
  const products = [{ ...rice }];
  const items = [{ id: rice.id, qty: 7 }];
  assert.deepEqual(inventory.check(products, items), { ok: true });
  inventory.reserve(products, items);
  assert.deepEqual(products, [{ ...rice, stock: 3 }]);
});

test('excess, empty and fully reserved sales fail', () => {
  for (const product of [rice, { ...rice, stock: 0, reserved: 0 }, { ...rice, stock: 2 }]) {
    const qty = product === rice ? 9 : 1;
    assert.deepEqual(inventory.check([product], [{ id: product.id, qty }]), rejected(product));
  }
});

test('unknown product fails check and reserve skips it', () => {
  const products = [{ ...rice }];
  const items = [{ id: 99, qty: 1 }];
  assert.deepEqual(inventory.check(products, items), { ok: false, msg: 'Unknown product 99' });
  inventory.reserve(products, items);
  assert.deepEqual(products, [rice]);
});

test('repeated lines share the same sellable stock', () => {
  const items = [{ id: rice.id, qty: 5 }, { id: rice.id, qty: 4 }];
  assert.deepEqual(inventory.check([rice], items), rejected(rice));
  items[1].qty = 3;
  assert.deepEqual(inventory.check([rice], items), { ok: true });
});
