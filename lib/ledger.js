var dates = require('./dates');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

// Monetary data may come from persisted numeric strings or HTML inputs.
function amountOrZero(value) {
  return value == null || value === '' ? 0 : Number(value);
}

function balanceOf(c) {
  return round2(amountOrZero(c.openingBalance) + amountOrZero(c.totalBilled) - amountOrZero(c.totalSettled));
}

function settlementAmount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return NaN;
  if (typeof value === 'string' && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return NaN;
  var amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
    return NaN;
  }
  amount = round2(amount);
  return amount > 0 ? amount : NaN;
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
      openingBalance: amountOrZero(c.openingBalance),
      totalBilled: amountOrZero(c.totalBilled),
      totalSettled: amountOrZero(c.totalSettled),
      balance: balanceOf(c)
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var currentBalance = balanceOf(c);
  var projected = round2(currentBalance + Number(orderTotal));

  if (c.creditLimit && projected > c.creditLimit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2(amountOrZero(c.totalBilled) + Number(orderTotal));
  c.balance = balanceOf(c);
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2(amountOrZero(c.totalBilled) - Number(orderTotal)));
  c.balance = balanceOf(c);
};

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var payment = settlementAmount(amount);
  if (!Number.isFinite(payment)) {
    return { ok: false, error: 'Settlement amount must be a finite positive monetary amount' };
  }

  // Validate before changing any account data or issuing a receipt.
  var settled = round2(amountOrZero(c.totalSettled) + payment);
  var balance = round2(amountOrZero(c.openingBalance) + amountOrZero(c.totalBilled) - settled);
  if (!Number.isSafeInteger(Math.round(settled * 100)) || !Number.isFinite(balance)) {
    return { ok: false, error: 'Invalid customer ledger totals' };
  }
  c.totalSettled = settled;
  c.balance = balance;

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: payment,
    mode: mode || 'upi',
    note: note || 'Khata settlement'
  };

  if (!db.settlements) db.settlements = [];
  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};
