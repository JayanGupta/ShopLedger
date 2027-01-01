// Run the normal app with an isolated store. Restart to reset the exercise.
var config = require('../config');
var store = require('../lib/store');
var db = require('../fixtures/workshop')();

Object.assign(config.shop, {
  name: 'Workshop Demo', phone: 'Demo', address: 'Sample store', gstin: 'Synthetic'
});
store.read = function () { return structuredClone(db); };
store.write = function (data) { db = structuredClone(data); };

var app = require('../server');
var server = app.listen(config.port, '127.0.0.1', function () {
  console.log('ShopLedger in-memory demo at http://127.0.0.1:' + server.address().port);
});
