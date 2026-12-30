// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Normalize stored dates and date-picker values to sortable YYYY-MM-DD keys.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var dayFirst = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dayFirst) return dayFirst[3] + '-' + dayFirst[2] + '-' + dayFirst[1];
  return s;
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) return 'FY21-22';
  var month = parseInt(parts[2], 10);
  var year = parseInt(parts[1], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
