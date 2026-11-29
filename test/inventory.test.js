const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const product = {
  id: 1,
  sku: 'RICE-1',
  name: 'Rice',
  hsn: '1006',
  price: 100,
  stock: 1,
  reserved: 0,
};

function lineItem({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('CURRENT BEHAVIOUR: qty 1 is accepted with 1 sellable', () => {
  assert.deepEqual(inventory.check([product], [lineItem(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: qty 2 is rejected with 1 sellable', () => {
  assert.deepEqual(inventory.check([product], [lineItem(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)',
  });
});

test('CURRENT BEHAVIOUR: qty 0 passes with 1 sellable', () => {
  assert.deepEqual(inventory.check([product], [lineItem(product, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock 4 with 3 reserved accepts qty 1', () => {
  const productWithHold = { ...product, stock: 4, reserved: 3 };

  assert.equal(inventory.getSellableStock(productWithHold), 1);
  assert.deepEqual(inventory.check([productWithHold], [lineItem(productWithHold, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock', () => {
  const stockedProduct = { ...product, stock: 4, reserved: 1 };
  const items = [lineItem(stockedProduct, 2)];
  const db = { products: [stockedProduct], orders: [] };

  const beforeOrder = { stock: stockedProduct.stock, reserved: stockedProduct.reserved };
  inventory.reserve(db.products, items);
  const afterReserve = { stock: stockedProduct.stock, reserved: stockedProduct.reserved };

  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items };
  db.orders.push(order);
  const result = orders.cancel(db, order.id, 'Cancelled from order desk');
  const afterCancel = { stock: stockedProduct.stock, reserved: stockedProduct.reserved };

  assert.equal(result.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 4, reserved: 1 },
    afterReserve: { stock: 2, reserved: 1 },
    afterCancel: { stock: 4, reserved: 1 },
  });
});

test('accepts exactly the sellable quantity and restores physical stock only once', () => {
  const stockedProduct = { ...product, stock: 4, reserved: 1 };
  const items = [lineItem(stockedProduct, 1), lineItem(stockedProduct, 2)];
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [stockedProduct], orders: [order] };
  const excess = [lineItem(stockedProduct, 2), lineItem(stockedProduct, 2)];

  const exactAccepted = inventory.check(db.products, [lineItem(stockedProduct, 3)]).ok;
  const excessAccepted = inventory.check(db.products, excess).ok;
  inventory.reserve(db.products, items);
  const stockAfterReserve = stockedProduct.stock;
  const cancelled = orders.cancel(db, order.id).ok;
  const stockAfterCancel = stockedProduct.stock;
  const cancelledAgain = orders.cancel(db, order.id).ok;

  assert.deepEqual({
    exactAccepted, excessAccepted, stockAfterReserve, cancelled, stockAfterCancel,
    cancelledAgain, stockAfterRetry: stockedProduct.stock, reserved: stockedProduct.reserved,
  }, {
    exactAccepted: true,
    excessAccepted: false,
    stockAfterReserve: 1,
    cancelled: true,
    stockAfterCancel: 4,
    cancelledAgain: false,
    stockAfterRetry: 4,
    reserved: 1,
  });
});
