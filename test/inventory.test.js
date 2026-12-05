const { test } = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('FIXED BEHAVIOUR: inventory.check allows buying exactly the last sellable unit', () => {
    const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];

    assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects a quantity above one sellable unit', () => {
    const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];

    assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity', () => {
    const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];

    assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: remaining sellable stock accounts for reserved units', () => {
    const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];

    assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check rejects a quantity above the remaining sellable quantity', () => {
    const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];

    assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('FIXED BEHAVIOUR: inventory.check aggregates duplicate product lines before checking stock', () => {
    const products = [{ id: 1, name: 'Rice', stock: 3, reserved: 0 }];

    assert.equal(inventory.check(products, [
        { id: 1, qty: 2 },
        { id: 1, qty: 2 }
    ]).ok, false);
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock exactly once', () => {
    const product = { id: 1, sku: 'RICE-001', name: 'Rice', stock: 4, reserved: 3 };
    const item = {
        id: 1,
        sku: 'RICE-001',
        name: 'Rice',
        hsn: '1006',
        price: 10,
        qty: 1
    };
    const db = {
        products: [product],
        orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [item], total: 10 }],
        customers: []
    };

    const before = { stock: product.stock, reserved: product.reserved };
    inventory.reserve(db.products, [item]);
    const afterReserve = { stock: product.stock, reserved: product.reserved };
    assert.equal(orders.cancel(db, 1001, 'Test cancellation').ok, true);
    const afterCancel = { stock: product.stock, reserved: product.reserved };

    assert.deepEqual(before, { stock: 4, reserved: 3 });
    assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
    assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
    assert.deepEqual(orders.cancel(db, 1001, 'Repeated cancellation'), {
        ok: false,
        error: 'Order #1001 is already cancelled'
    });
    assert.equal(product.stock, 4);
});
