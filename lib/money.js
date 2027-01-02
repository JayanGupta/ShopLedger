// Round rupee amounts to paise at the same boundaries throughout the app.
exports.round2 = function (n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
};

exports.parseAmount = function (value) {
  if (typeof value === 'string' && /^(?:\d+\.?\d*|\.\d+)$/.test(value.trim())) {
    value = Number(value);
  }
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) return NaN;
  return exports.round2(value);
};
