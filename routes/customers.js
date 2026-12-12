var express = require('express');
var store = require('../lib/store');
var ledger = require('../lib/ledger');

var router = express.Router();

function publicSettlement(entry) {
  var data = Object.assign({}, entry);
  delete data.requestId;
  return data;
}

router.get('/customers', function (req, res) {
  var db = store.read();
  res.json({
    customers: ledger.listCustomers(db),
    settlements: (db.settlements || []).slice(0, 25).map(publicSettlement)
  });
});

router.post('/customers/:id/settle', function (req, res) {
  var requestId = req.get('Idempotency-Key') || '';
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(requestId)) {
    return res.status(400).json({ error: 'Provide an Idempotency-Key of 16 to 128 letters, digits, underscores or hyphens' });
  }
  var db = store.read();
  var body = req.body || {};

  var result = ledger.recordSettlement(
    db,
    req.params.id,
    body.amount,
    body.mode,
    body.note,
    requestId
  );

  if (!result.ok) {
    return res.status(result.conflict ? 409 : 400).json({ error: result.error });
  }

  if (result.replayed) {
    return res.json({ ok: true, replayed: true, settlement: publicSettlement(result.settlement), customer: result.customer });
  }

  store.appendAudit(
    db,
    'KHATA_SETTLEMENT',
    result.customer.name + ' settled ₹' + result.settlement.amount.toFixed(2) + ' via ' + String(result.settlement.mode).toUpperCase()
  );
  store.write(db);

  res.status(201).json({ ok: true, settlement: publicSettlement(result.settlement), customer: result.customer });
});

module.exports = router;
