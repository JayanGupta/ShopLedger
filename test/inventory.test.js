const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');

function products() {
  return [
    { id: 1, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 2, sku: 'SPC-001', name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 },
    { id: 3, name: 'Rice', stock: 10, reserved: 2 },
    { id: 4, stock: 0, reserved: 0 },
    { id: 5, stock: 3, reserved: 3 },
    { id: 6, stock: 2, reserved: 4 }
  ];
}

test('sellable excludes reservations and floors at zero', () => {
  assert.deepEqual(products().map(inventory.getSellableStock), [1, 1, 8, 0, 0, 0]);
});

for (const [name, id, quantities, allowed] of [
  ['last ghee', 1, [1], true],
  ['last chilli', 2, [1], true],
  ['all eight', 3, [8], true],
  ['below limit', 3, [7], true],
  ['above limit', 3, [9], false],
  ['empty', 4, [1], false],
  ['fully reserved', 5, [1], false],
  ['over-reserved', 6, [1], false],
  ['unknown product', 99, [1], false],
  ['split exact', 3, [3, 5], true],
  ['split excess', 3, [4, 5], false]
]) {
  test(name, () => {
    const catalog = products();
    const items = quantities.map(qty => ({ id, qty }));
    const result = inventory.check(catalog, items);
    assert.equal(result.ok, allowed);
    if (!allowed) assert.match(result.msg, id === 99 ? /Unknown product/ : /out of stock/);
    assert.deepEqual(catalog, products());
  });
}

test('multi-product sale preserves wholesale holds', () => {
  const catalog = products();
  catalog[0].stock = 5;
  const items = [{ id: 1, qty: 2 }, { id: 3, qty: 3 }, { id: 3, qty: 5 }];
  assert.equal(inventory.check(catalog, items).ok, true);
  inventory.reserve(catalog, items);
  assert.deepEqual(catalog.map(p => [p.stock, p.reserved]),
    [[3, 0], [4, 3], [2, 2], [0, 0], [3, 3], [2, 4]]);
});

test('mixed ID types share a single stock limit', () => {
  const catalog = products();
  assert.equal(inventory.check(catalog, [{ id: 3, qty: 4 }, { id: '3', qty: 5 }]).ok, false);
  assert.deepEqual(catalog, products());
});
