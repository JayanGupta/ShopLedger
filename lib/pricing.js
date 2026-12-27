var tax = require('./tax');
var coupons = require('./coupons');

const { round2, paise, rupees, share, sum } = require('./money');

exports.round2 = round2;

exports.subtotal = function (items) {
  var s = 0;
  for (var i = 0; i < items.length; i++) {
    s += paise(items[i].price) * Number(items[i].qty);
  }
  return rupees(s);
};

exports.discount = function (subtotal, code) {
  return coupons.calculateDiscount(subtotal, code);
};

// Updated Jul 2021 (Vikram):
// 1. Apportion cart-level coupon discount across line items proportionally
// 2. Apply item-specific HSN GST slab (5%, 12%, 18%) on post-discount taxable value
exports.computeTotals = function (items, code) {
  var sub = exports.subtotal(items);
  var disc = exports.discount(sub, code);
  const grossPaise = paise(sub);
  const discountPaise = paise(disc);
  let grossSoFar = 0;
  let allocated = 0;

  var totalTax = 0;
  var lineBreakdowns = [];

  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    const cents = paise(it.price) * Number(it.qty);
    grossSoFar += cents;
    // Cumulative rounding allocates the residual exactly once.
    const target = grossPaise ? share(discountPaise, grossSoFar, grossPaise) : 0;
    const discount = target - allocated;
    allocated = target;
    const rate = tax.getRateForItem(it);
    const lineTaxPaise = share(cents - discount, Math.round(rate * 10000), 10000);
    totalTax += lineTaxPaise;
    const lineGross = rupees(cents);
    const lineDiscount = rupees(discount);
    const lineTaxable = rupees(cents - discount);
    const lineTax = rupees(lineTaxPaise);
    lineBreakdowns.push({
      id: it.id,
      name: it.name,
      hsn: it.hsn || '',
      gstPercent: Math.round(rate * 10000) / 100,
      gross: lineGross,
      discount: lineDiscount,
      taxable: lineTaxable,
      tax: lineTax,
      net: rupees(cents - discount + lineTaxPaise)
    });
  }

  totalTax = rupees(totalTax);
  var taxable = rupees(grossPaise - discountPaise);
  var split = tax.splitCgstSgst(totalTax);

  return {
    subtotal: round2(sub),
    discount: round2(disc),
    taxable: taxable,
    tax: round2(totalTax),
    cgst: split.cgst,
    sgst: split.sgst,
    total: sum(taxable, totalTax),
    lines: lineBreakdowns
  };
};
