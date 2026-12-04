var express = require('express');
var store = require('../lib/store');
var ledger = require('../lib/ledger');
var auth = require('../middleware/auth');
var validation = require('../lib/validation');

var router = express.Router();

router.get('/customers', function (req, res) {
  var db = store.read();
  res.json({
    customers: ledger.listCustomers(db),
    settlements: (db.settlements || []).slice(0, 25)
  });
});

router.post('/customers/:id/settle', auth.requireAdminKey, function (req, res) {
  var validationError = validation.settlement(req.body || {}, req.params.id);
  if (validationError) return res.status(400).json({ error: validationError });

  var db = store.read();
  var body = req.body || {};
  var amount = Number(body.amount);
  var mode = (body.mode || 'upi').toLowerCase();
  var note = body.note || '';
  var result = ledger.recordSettlement(db, req.params.id, amount, mode, note);

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(
    db,
    'KHATA_SETTLEMENT',
    result.customer.name + ' settled ₹' + amount + ' via ' + mode.toUpperCase()
  );
  store.write(db);

  res.status(201).json(result);
});

module.exports = router;
