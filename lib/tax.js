var config = require('../config');

// Archived checkout schedule from cfc7803, for orders saved without line-level tax.
var legacyTax = {
  defaultRate: 0.18,
  hsnSlabs: {
    '1006': 5, '0713': 5, '1104': 5, '1512': 5, '1508': 5, '1701': 5,
    '0405': 12, '0904': 12, '0902': 18, '0901': 18, '2106': 18
  }
};

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

exports.round2 = round2;

// Resolves the GST rate (as a decimal, e.g. 0.05, 0.12, 0.18) for a product or order line item
function rateForItem(item, rules) {
  if (!item) return rules.defaultRate;

  if (typeof item.gstRate === 'number' && !isNaN(item.gstRate)) {
    return item.gstRate > 1 ? item.gstRate / 100 : item.gstRate;
  }

  if (item.hsn && rules.hsnSlabs && rules.hsnSlabs[item.hsn] != null) {
    return rules.hsnSlabs[item.hsn] / 100;
  }

  return rules.defaultRate;
}

exports.getRateForItem = function (item) {
  return rateForItem(item, config.tax);
};

exports.getLegacyRateForItem = function (item) {
  return rateForItem(item, legacyTax);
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
