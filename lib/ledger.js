var dates = require('./dates');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

function findCustomer(db, id) {
  if (!id || !db.customers) return null;
  for (var i = 0; i < db.customers.length; i++) {
    if (db.customers[i].id == id) return db.customers[i];
  }
  return null;
}

exports.findCustomer = findCustomer;

exports.listCustomers = function (db) {
  return (db.customers || []).map(function (c) {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      type: c.type || 'Retail',
      gstin: c.gstin || '',
      creditLimit: c.creditLimit || 5000,
      openingBalance: c.openingBalance || 0,
      totalBilled: c.totalBilled || 0,
      totalSettled: c.totalSettled || 0,
      balance: round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0))
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var currentBalance = round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0));
  var projected = round2(currentBalance + Number(orderTotal));

  if (c.creditLimit != null && projected > c.creditLimit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2((c.totalBilled || 0) + Number(orderTotal));
  c.balance = round2((c.openingBalance || 0) + c.totalBilled - (c.totalSettled || 0));
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2((c.totalBilled || 0) - Number(orderTotal)));
  c.balance = round2((c.openingBalance || 0) + c.totalBilled - (c.totalSettled || 0));
};

var ALLOWED_SETTLEMENT_MODES = ['cash', 'upi', 'card', 'neft', 'bank', 'cheque'];

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var parsedAmount = NaN;
  if (typeof amount === 'number') {
    parsedAmount = amount;
  } else if (typeof amount === 'string') {
    var trimmed = amount.trim();
    if (/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
      parsedAmount = Number(trimmed);
    }
  }
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return { ok: false, error: 'Settlement amount must be greater than zero' };
  }

  var existingOpening = c.openingBalance == null ? 0 : Number(c.openingBalance);
  var existingBilled = c.totalBilled == null ? 0 : Number(c.totalBilled);
  var existingSettled = c.totalSettled == null ? 0 : Number(c.totalSettled);
  if (!Number.isFinite(existingOpening) || !Number.isFinite(existingBilled) || !Number.isFinite(existingSettled)) {
    return { ok: false, error: 'Customer ledger totals are corrupted' };
  }

  var normalizedMode = 'upi';
  if (mode != null && mode !== '') {
    if (typeof mode !== 'string') {
      return { ok: false, error: 'Invalid payment mode' };
    }
    normalizedMode = mode.trim().toLowerCase();
    if (ALLOWED_SETTLEMENT_MODES.indexOf(normalizedMode) === -1) {
      return { ok: false, error: 'Invalid payment mode' };
    }
  }

  var normalizedNote = 'Khata settlement';
  if (note != null && note !== '') {
    if (typeof note !== 'string') {
      return { ok: false, error: 'Invalid settlement note' };
    }
    normalizedNote = note.replace(/[\r\n\x00-\x1f\x7f]/g, ' ').trim().slice(0, 200) || 'Khata settlement';
  }

  var totalSettled = round2(existingSettled + parsedAmount);
  if (parsedAmount !== round2(parsedAmount) || !Number.isSafeInteger(Math.round(totalSettled * 100))) {
    return { ok: false, error: 'Settlement must be representable in whole paise' };
  }

  // Update customer ledger totals
  c.totalSettled = totalSettled;
  c.balance = round2(existingOpening + existingBilled - c.totalSettled);

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: parsedAmount,
    mode: normalizedMode,
    note: normalizedNote
  };

  if (!db.settlements) db.settlements = [];
  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};
