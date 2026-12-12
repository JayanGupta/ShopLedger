var dates = require('./dates');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

function customerBalance(customer) {
  return round2(Number(customer.openingBalance || 0) + Number(customer.totalBilled || 0) - Number(customer.totalSettled || 0));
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
      openingBalance: Number(c.openingBalance || 0),
      totalBilled: Number(c.totalBilled || 0),
      totalSettled: Number(c.totalSettled || 0),
      balance: customerBalance(c)
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var currentBalance = customerBalance(c);
  var projected = round2(currentBalance + Number(orderTotal));

  if (c.creditLimit && projected > c.creditLimit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2(Number(c.totalBilled || 0) + Number(orderTotal));
  c.balance = customerBalance(c);
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2((c.totalBilled || 0) - Number(orderTotal)));
  c.balance = customerBalance(c);
};

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note, requestId) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var payment = typeof amount === 'number' || typeof amount === 'string' ? round2(amount) : NaN;
  if (!Number.isFinite(payment) || payment <= 0) {
    return { ok: false, error: 'Settlement amount must be greater than zero' };
  }
  if ((mode != null && typeof mode !== 'string') || (note != null && typeof note !== 'string')) {
    return { ok: false, error: 'Settlement mode and note must be text' };
  }
  mode = mode || 'upi';
  note = note || 'Khata settlement';

  if (!db.settlements) db.settlements = [];
  var existing = requestId && db.settlements.find(function (entry) { return entry.requestId === requestId; });
  if (existing) {
    if (existing.customerId !== c.id || existing.amount !== payment || existing.mode !== mode || existing.note !== note) {
      return { ok: false, conflict: true, error: 'This payment request was already used with different details' };
    }
    return { ok: true, replayed: true, settlement: existing, customer: c };
  }

  // Update customer ledger totals
  c.totalSettled = round2(Number(c.totalSettled || 0) + payment);
  c.balance = customerBalance(c);

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: payment,
    mode: mode,
    note: note,
    requestId: requestId
  };

  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};
