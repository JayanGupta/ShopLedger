'use strict';

var pricing = require('../lib/pricing');

function toPaise(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  var number = Number(value);
  if (!isFinite(number)) return null;
  return Math.round((number + 1e-9) * 100);
}

function money(paise) {
  return Math.round(paise) / 100;
}

function settlementRepair(customer, settlements) {
  if (typeof customer.totalSettled !== 'string') return null;
  var raw = customer.totalSettled.trim();
  var settledPaise = toPaise(raw);
  var entries = (settlements || []).filter(function (entry) {
    return entry.customerId == customer.id;
  });
  var amounts = [];
  var historyPaise = 0;
  for (var i = 0; i < entries.length; i++) {
    var amountPaise = toPaise(entries[i].amount);
    if (amountPaise === null || amountPaise < 0) {
      return { customerId: customer.id, status: 'manual-review', previousValue: customer.totalSettled, reason: 'Settlement history contains an invalid amount.' };
    }
    amounts.push(amountPaise);
    historyPaise += amountPaise;
  }

  if (settledPaise !== null && historyPaise === settledPaise) {
    return { customerId: customer.id, status: 'repair', previousValue: customer.totalSettled, repairedValue: money(settledPaise), reason: 'Numeric string agrees with recorded settlement history.' };
  }

  if (settledPaise !== null && amounts.length > 0) {
    for (var j = 0; j < amounts.length; j++) {
      var previousPaise = historyPaise - amounts[j];
      var concatenated = String(money(previousPaise)) + String(money(amounts[j]));
      if (concatenated === raw) {
        return { customerId: customer.id, status: 'repair', previousValue: customer.totalSettled, repairedValue: money(historyPaise), reason: 'Reconstructed from the settlement entries that produced string concatenation.' };
      }
    }
  }

  return {
    customerId: customer.id,
    status: 'manual-review',
    previousValue: customer.totalSettled,
    historyTotal: money(historyPaise),
    reason: entries.length ? 'Stored total does not reconcile with settlement history.' : 'No settlement history is available to prove the repair.'
  };
}

exports.analyze = function (db) {
  var report = { customerRepairs: [], orderSnapshots: [] };
  (db.customers || []).forEach(function (customer) {
    var repair = settlementRepair(customer, db.settlements || []);
    if (repair) report.customerRepairs.push(repair);
  });
  (db.orders || []).forEach(function (order) {
    if (order.billingBreakdown) return;
    var breakdown = pricing.computeTotals(order.items || [], order.coupon || '');
    var recordedTotal = toPaise(order.total);
    var computedTotal = toPaise(breakdown.total);
    report.orderSnapshots.push({
      orderId: order.id,
      status: 'snapshot',
      billingBreakdown: breakdown,
      recordedTotal: order.total,
      recomputedTotal: breakdown.total,
      difference: recordedTotal === null || computedTotal === null ? null : money(computedTotal - recordedTotal),
      matchesRecordedTotal: recordedTotal !== null && computedTotal === recordedTotal
    });
  });
  return report;
};

exports.apply = function (db, report) {
  (report.customerRepairs || []).forEach(function (repair) {
    if (repair.status !== 'repair') return;
    var customer = (db.customers || []).filter(function (entry) { return entry.id == repair.customerId; })[0];
    if (!customer) return;
    customer.totalSettled = repair.repairedValue;
    var opening = toPaise(customer.openingBalance || 0);
    var billed = toPaise(customer.totalBilled || 0);
    var settled = toPaise(customer.totalSettled);
    if (opening !== null && billed !== null && settled !== null) {
      customer.balance = money(opening + billed - settled);
    }
  });
  (report.orderSnapshots || []).forEach(function (snapshot) {
    var order = (db.orders || []).filter(function (entry) { return entry.id == snapshot.orderId; })[0];
    if (order && !order.billingBreakdown) {
      order.billingBreakdown = JSON.parse(JSON.stringify(snapshot.billingBreakdown));
    }
  });
};

function main() {
  var applyChanges = process.argv.indexOf('--apply') !== -1;
  var store = require('../lib/store');
  var db = store.read();
  var report = exports.analyze(db);
  console.log(JSON.stringify({ mode: applyChanges ? 'apply' : 'dry-run', report: report }, null, 2));
  if (!applyChanges) {
    console.log('Dry run only. Re-run with --apply to write the listed repairs and snapshots.');
    return;
  }
  exports.apply(db, report);
  store.write(db);
  console.log('Applied eligible customer repairs and missing invoice snapshots. Manual-review records were left unchanged.');
}

if (require.main === module) main();
