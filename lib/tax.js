var config = require('../config');

var round2 = require('./money').round2;

exports.round2 = round2;

// Resolves the GST rate (as a decimal, e.g. 0.05, 0.12, 0.18) for a product or order line item
exports.getRateForItem = function (item) {
  if (!item) return config.tax.defaultRate;

  var rate = item.gstRate;
  if (typeof rate === 'string' && rate.trim()) rate = Number(rate);
  if (Number.isFinite(rate) && rate >= 0 && rate <= 100) {
    return rate > 1 ? rate / 100 : rate;
  }

  var hsn = String(item.hsn || '').trim();
  if (/^\d{4,8}$/.test(hsn)) {
    var slab = config.tax.hsnSlabs[hsn.slice(0, 4)];
    if (slab != null) return slab / 100;
  }

  return config.tax.defaultRate;
};

exports.getSlabPercent = function (item) {
  return Math.round(exports.getRateForItem(item) * 100);
};

// Intra-state Maharashtra supply splits GST equally into CGST + SGST
exports.splitCgstSgst = function (taxAmount) {
  var half = round2(taxAmount / 2);
  var remainder = round2(taxAmount - half);
  return {
    cgst: half,
    sgst: remainder
  };
};
