'use strict';

// A version marker alone does not prove a restored file contains the financial safeguards.
const immutable = ['order_lines','invoices','stock_movements','ledger_entries',
  'cancellations','audit_events','operations','settlements'];
const required = {
  table: [...immutable, 'products','customers','users','orders','counters'],
  view: ['account_balances'],
  trigger: ['apply_movement','frozen_sale','freeze_invoiced_lines','check_ledger_source',
    'check_movement_source', ...immutable.flatMap(table =>
      ['DELETE','UPDATE'].map(action => 'lock_' + table + '_' + action))]
};

exports.assertPrepared = function (db) {
  const fail = () => { throw Error('Expected a prepared ShopLedger v2 database'); };
  if (db.prepare('PRAGMA user_version').get().user_version !== 2) fail();
  const objects = new Set(db.prepare('SELECT type,name FROM sqlite_schema').all()
    .map(row => row.type + ':' + row.name));
  for (const [type, names] of Object.entries(required)) {
    for (const name of names) if (!objects.has(type + ':' + name)) fail();
  }
  if (!db.prepare('SELECT 1 FROM counters WHERE id=1').get()) fail();
};
