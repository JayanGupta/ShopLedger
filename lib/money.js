'use strict';
function integer(value) {
  if (!Number.isSafeInteger(value)) throw RangeError('Amount outside supported range');
  return value;
}
function paise(rupees) {
  const n = Number(rupees);
  return integer(Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON * Math.abs(n)) * 100)) || 0;
}
function rupees(value) { return integer(value) / 100; }
function sum(...amounts) {
  return rupees(amounts.reduce((total, amount) => integer(total + paise(amount)), 0));
}
// Non-negative amounts. Round half a paise up, using exact intermediate products.
function share(amount, numerator, denominator) {
  const d = BigInt(denominator);
  return integer(Number((BigInt(amount) * BigInt(numerator) + d / 2n) / d));
}
module.exports = { paise, rupees, sum, share, round2: value => rupees(paise(value)) };
