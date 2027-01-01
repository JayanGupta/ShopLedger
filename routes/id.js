// Accept JSON integers or decimal digits from URL parameters and forms.
module.exports = function parseId(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
};
