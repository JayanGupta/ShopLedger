var dates = require('./dates');

function toPaise(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  var parts = /^([+-]?)(\d*)(?:\.(\d{0,2}))?$/.exec(String(value).trim());
  if (!parts || (!parts[2] && !parts[3])) return null;
  var magnitude = Number(parts[2] + (parts[3] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(magnitude)) return null;
  return parts[1] === '-' ? -magnitude : magnitude;
}

function toRupees(paise) {
  if (!Number.isSafeInteger(paise)) return null;
  var rupees = paise / 100;
  return toPaise(rupees) === paise ? rupees : null;
}

function readAccount(customer) {
  var opening = toPaise(customer.openingBalance ?? 0);
  var billed = toPaise(customer.totalBilled ?? 0);
  var settled = toPaise(customer.totalSettled ?? 0);
  if ([opening, billed, settled].includes(null)) return null;
  return { opening: opening, billed: billed, settled: settled };
}

function balanceInPaise(account) {
  var debits = account.opening + account.billed;
  return Number.isSafeInteger(debits) ? debits - account.settled : null;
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
    var account = readAccount(c);
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      type: c.type || 'Retail',
      gstin: c.gstin || '',
      creditLimit: c.creditLimit || 5000,
      openingBalance: account ? toRupees(account.opening) : (c.openingBalance ?? 0),
      totalBilled: account ? toRupees(account.billed) : (c.totalBilled ?? 0),
      totalSettled: account ? toRupees(account.settled) : (c.totalSettled ?? 0),
      balance: account ? toRupees(balanceInPaise(account)) : null
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var account = readAccount(c);
  var charge = toPaise(orderTotal);
  var limit = toPaise(c.creditLimit ?? 0);
  if (!account || charge === null || charge < 0 || limit === null) {
    return { ok: false, error: 'Invalid Khata balance or charge' };
  }
  account.billed += charge;
  var billed = toRupees(account.billed);
  var balance = balanceInPaise(account);
  var projected = toRupees(balance);
  if (billed === null || projected === null) {
    return { ok: false, error: 'Charge would produce an invalid Khata balance' };
  }
  if (limit && balance > limit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = billed;
  c.balance = projected;
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  var account = readAccount(c);
  var debit = toPaise(orderTotal);
  if (!account || debit === null || debit < 0) return;
  account.billed = Math.max(0, account.billed - debit);
  var billed = toRupees(account.billed);
  var balance = toRupees(balanceInPaise(account));
  if (billed === null || balance === null) return;
  c.totalBilled = billed;
  c.balance = balance;
};

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var payment = toPaise(amount);
  var paid = toRupees(payment);
  if (paid === null || paid <= 0) {
    return { ok: false, error: 'Settlement amount must be positive and use whole paise' };
  }
  var account = readAccount(c);
  if (!account) return { ok: false, error: 'Invalid stored Khata balance' };
  account.settled += payment;
  var settled = toRupees(account.settled);
  var balance = toRupees(balanceInPaise(account));
  if (settled === null || balance === null) {
    return { ok: false, error: 'Settlement would produce an invalid Khata balance' };
  }

  c.totalSettled = settled;
  c.balance = balance;

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: paid,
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
