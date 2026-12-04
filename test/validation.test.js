var assert = require('assert');
var validation = require('../lib/validation');

assert.strictEqual(validation.order({ items: [{ id: 1, qty: 2 }], paymentMode: 'cash' }), null);
assert.ok(validation.order({ items: [] }));
assert.ok(validation.order({ items: [{ id: 1, qty: 0 }] }));
assert.ok(validation.order({ items: [{ id: 1, qty: 1.5 }] }));
assert.ok(validation.order({ items: [{ id: 1, qty: 1 }, { id: 1, qty: 2 }] }));
assert.ok(validation.order({ items: [{ id: 1, qty: 1 }], paymentMode: 'crypto' }));
assert.ok(validation.order({ items: [{ id: 1, qty: 1 }], customerId: 'nope' }));

assert.strictEqual(validation.settlement({ amount: '10.50', mode: 'upi' }, '12'), null);
assert.ok(validation.settlement({ amount: 'NaN' }, '12'));
assert.ok(validation.settlement({ amount: -1 }, '12'));
assert.ok(validation.settlement({ amount: 5, mode: 'cheque' }, '12'));
assert.ok(validation.settlement({ amount: 5, note: 'x'.repeat(501) }, '12'));
console.log('Request validation tests passed');