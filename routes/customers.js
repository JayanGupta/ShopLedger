var express = require('express');
var store = require('../lib/store');
var ledger = require('../lib/ledger');

var router = express.Router();

router.get('/customers', function (req, res) {
  var db = store.read();
  res.json({
    customers: ledger.listCustomers(db),
    settlements: (db.settlements || []).slice(0, 25)
  });
});

router.post('/customers/:id/settle', function (req, res) {
  var body = req.body || {};
  var rawAmount = body.amount;
  var validAmount = typeof rawAmount === 'number' ||
    (typeof rawAmount === 'string' && /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(rawAmount.trim()));
  var amount = validAmount ? Number(rawAmount) : NaN;
  if (!isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Settlement amount must be a positive valid amount' });
  }

  var db = store.read();
  var result = ledger.recordSettlement(
    db,
    req.params.id,
    amount,
    body.mode || 'upi',
    body.note || ''
  );

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(
    db,
    'KHATA_SETTLEMENT',
    result.customer.name + ' settled ₹' + result.settlement.amount + ' via ' + (body.mode || 'upi').toUpperCase()
  );
  store.write(db);

  res.status(201).json(result);
});

module.exports = router;
