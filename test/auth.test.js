var assert = require('assert');
var auth = require('../middleware/auth');

function invoke(middleware, headers, body) {
  var outcome = { status: 200, payload: null, nextCalled: false, role: null };
  var req = {
    body: body || {},
    get: function (name) { return headers[name.toLowerCase()]; }
  };
  var res = {
    status: function (code) { outcome.status = code; return this; },
    json: function (payload) { outcome.payload = payload; return this; }
  };
  middleware(req, res, function () {
    outcome.nextCalled = true;
    outcome.role = req.authRole || null;
  });
  return outcome;
}

async function run() {
  delete process.env.API_KEY;
  delete process.env.ADMIN_KEY;
  assert.strictEqual(invoke(auth.requireApiKey, {}).status, 503);

  process.env.API_KEY = 'staff-test-key';
  process.env.ADMIN_KEY = 'admin-test-key';
  assert.strictEqual(invoke(auth.requireApiKey, {}).status, 401);
  assert.strictEqual(invoke(auth.requireApiKey, { 'x-api-key': 'wrong' }).status, 401);

  var staff = invoke(auth.requireApiKey, { 'x-api-key': 'staff-test-key' });
  assert.strictEqual(staff.nextCalled, true);
  assert.strictEqual(staff.role, 'staff');

  var admin = invoke(auth.requireApiKey, { 'x-admin-key': 'admin-test-key' });
  assert.strictEqual(admin.nextCalled, true);
  assert.strictEqual(admin.role, 'admin');

  var configuredAdminKey = process.env.ADMIN_KEY;
  delete process.env.ADMIN_KEY;
  assert.strictEqual(invoke(auth.requireAdminKey, { 'x-admin-key': 'anything' }).status, 503);
  process.env.ADMIN_KEY = configuredAdminKey;

  assert.strictEqual(invoke(auth.requireAdminKey, { 'x-api-key': 'staff-test-key' }).status, 403);
  assert.strictEqual(invoke(auth.requireAdminKey, { 'x-admin-key': 'admin-test-key' }).nextCalled, true);
  assert.strictEqual(invoke(auth.requireAdminForKhata, {}, { paymentMode: 'khata' }).status, 403);
  assert.strictEqual(invoke(auth.requireAdminForKhata, {}, { paymentMode: 'cash' }).nextCalled, true);

  delete process.env.API_KEY;
  delete process.env.ADMIN_KEY;
  console.log('Authentication middleware tests passed');
}

run().catch(function (err) {
  console.error(err);
  process.exitCode = 1;
});