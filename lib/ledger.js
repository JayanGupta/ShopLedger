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

  if (c.creditLimit && projected > c.creditLimit) {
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

// Convert monetary values to safe integer paise before arithmetic.
function toSafePaise(value) {
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) return null;
  var rounded = round2(value);
  var paise = Math.round(rounded * 100);
  if (!Number.isSafeInteger(paise) || paise / 100 !== rounded) return null;
  return paise;
}

function moneyFromPaise(paise) {
  if (!Number.isSafeInteger(paise)) return null;
  var value = paise / 100;
  if (Math.round(value * 100) !== paise) return null;
  return value;
}

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var payment = (typeof amount === 'number' ||
    (typeof amount === 'string' && amount.trim() !== '')) ? Number(amount) : NaN;
  if (!Number.isFinite(payment) || payment <= 0) {
    return { ok: false, error: 'Settlement amount must be a finite number greater than zero' };
  }

  var paymentPaise = toSafePaise(payment);
  if (paymentPaise === null) {
    return { ok: false, error: 'Settlement amount exceeds the safe monetary range' };
  }
  if (paymentPaise <= 0) {
    return { ok: false, error: 'Settlement amount must be greater than zero after rounding' };
  }

  var opening = toSafePaise(Number(c.openingBalance == null ? 0 : c.openingBalance));
  var billed = toSafePaise(Number(c.totalBilled == null ? 0 : c.totalBilled));
  var settled = toSafePaise(Number(c.totalSettled == null ? 0 : c.totalSettled));
  if (opening === null || billed === null || settled === null) {
    return { ok: false, error: 'Customer totals exceed the safe monetary range' };
  }

  var newSettledPaise = settled + paymentPaise;
  var grossPaise = opening + billed;
  var balancePaise = grossPaise - newSettledPaise;
  var newSettled = moneyFromPaise(newSettledPaise);
  var newBalance = moneyFromPaise(balancePaise);
  var roundedPayment = moneyFromPaise(paymentPaise);
  if (!Number.isSafeInteger(grossPaise) || newSettled === null ||
      newBalance === null || roundedPayment === null) {
    return { ok: false, error: 'Settlement totals exceed the safe monetary range' };
  }
  if (!Number.isSafeInteger(db.nextSettlementId) || db.nextSettlementId < 1 ||
      !Number.isSafeInteger(db.nextSettlementId + 1)) {
    return { ok: false, error: 'Invalid settlement sequence' };
  }
  if (db.settlements && !Array.isArray(db.settlements)) {
    return { ok: false, error: 'Invalid settlement records' };
  }

  var entry = {
    id: db.nextSettlementId,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: roundedPayment,
    mode: mode || 'upi',
    note: note || 'Khata settlement'
  };

  c.totalSettled = newSettled;
  c.balance = newBalance;
  db.nextSettlementId++;
  if (!db.settlements) db.settlements = [];
  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};
