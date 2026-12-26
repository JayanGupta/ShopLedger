var express = require('express');
var lazyStore = require('../lib/lazyStore');
var ledger = require('../lib/ledger');
var authz = require('../lib/auth/authorization');
var businessTransaction = require('../lib/businessTransaction');
var idempotency = require('../lib/idempotency');

function createRouter(options) {
  options = options || {};
  var dataStore = options.store || lazyStore;
  var csrfProtection = options.csrfProtection || function (req, res) { return res.status(403).json({ error: 'Invalid CSRF token' }); };
  var customerReader = authz.requireRole('Cashier', 'Finance', 'Manager', 'Administrator', 'Customer');
  var settlementOperator = authz.requireRole('Cashier', 'Finance', 'Manager', 'Administrator');
  var router = express.Router();

router.get('/customers', customerReader, function (req, res) {
  var db = dataStore.read();
  var customers = ledger.listCustomers(db);
  var settlements = (db.settlements || []).slice(0, 25);
  var staff = authz.hasAnyRole(req, ['Cashier', 'Finance', 'Manager', 'Administrator']);
  if (!staff) {
    customers = customers.filter(function (customer) { return authz.isCustomerOwner(req, customer.id); });
    settlements = settlements.filter(function (settlement) { return authz.isCustomerOwner(req, settlement.customerId); });
  }
  res.json({
    customers: customers,
    settlements: settlements
  });
});

router.post('/customers/:id/settle', settlementOperator, csrfProtection, function (req, res) {
  var body = req.body || {};
  var idem = idempotency.prepare(req, 'customer.settle', { customerId: req.params.id, body: body });
  if (!idem.ok) return res.status(400).json({ error: idem.error });
  var outcome = businessTransaction.run(dataStore, function (db) {
    var prior = idempotency.check(db, idem);
    if (prior) return prior;
    var amount = typeof body.amount === 'string' && body.amount.trim() ? Number(body.amount) : body.amount;\n    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return { commit: false, status: 400, error: 'Settlement amount must be a finite number greater than zero' };
    var mode = ledger.normalizeSettlementMode(body.mode);
    if (!mode) return { commit: false, status: 400, error: 'Settlement mode must be cash, upi, or neft' };
    var result = ledger.recordSettlement(db, req.params.id, amount, mode, body.note || '');
    if (!result.ok) return { commit: false, status: 400, error: result.error };
    dataStore.appendAudit(
      db,
      'KHATA_SETTLEMENT',
      result.customer.name + ' settled ₹' + amount + ' via ' + mode.toUpperCase()
    );
    idempotency.record(db, idem, 201, result);
    return { commit: true, status: 201, body: result };
  });

  if (outcome.replay) return res.status(outcome.status).json(outcome.body);
  if (!outcome.commit) return res.status(outcome.status).json({ error: outcome.error });
  return res.status(outcome.status).json(outcome.body);
});

  return router;
}

module.exports = createRouter();
module.exports.createRouter = createRouter;
