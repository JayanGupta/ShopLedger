var dates = require('./dates');
var round2 = require('./pricing').round2;

function creditLimit(customer) {
  return customer.creditLimit == null ? 5000 : Number(customer.creditLimit);
}

function balance(customer) {
  return round2(Number(customer.openingBalance || 0) + Number(customer.totalBilled || 0) -
    Number(customer.totalSettled || 0));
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
      creditLimit: creditLimit(c),
      openingBalance: c.openingBalance || 0,
      totalBilled: c.totalBilled || 0,
      totalSettled: c.totalSettled || 0,
      balance: balance(c)
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var limit = creditLimit(c);
  var projected = round2(balance(c) + Number(orderTotal));

  if (projected > limit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + limit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2(Number(c.totalBilled || 0) + Number(orderTotal));
  c.balance = balance(c);
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2((c.totalBilled || 0) - Number(orderTotal)));
  c.balance = balance(c);
};

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var input = typeof amount === 'number' || typeof amount === 'string' ? String(amount).trim() : '';
  var payment = Number(input);
  var paise = Math.round(payment * 100);
  if (!/^(?:\d+(?:\.\d{0,2}0*)?|\.\d{1,2}0*)$/.test(input) ||
      !Number.isSafeInteger(paise) || paise <= 0 || paise / 100 !== payment) {
    return { ok: false, error: 'Settlement amount must be positive and in whole paise (up to two decimal places)' };
  }

  var settledPaise = Math.round(Number(c.totalSettled || 0) * 100) + paise;
  if (!Number.isSafeInteger(settledPaise) || Math.round(settledPaise / 100 * 100) !== settledPaise) {
    return { ok: false, error: 'Settlement total is outside the supported range' };
  }
  c.totalSettled = settledPaise / 100;
  c.balance = balance(c);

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
