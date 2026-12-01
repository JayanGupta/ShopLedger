// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Accepts stored DD/MM/YYYY dates and date-picker YYYY-MM-DD values, returning a sortable key.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var parts;
  if (s.indexOf('/') !== -1) {
    parts = s.split('/');
    if (parts.length === 3) return parts[2] + '-' + parts[1] + '-' + parts[0];
  } else if (s.indexOf('-') !== -1) {
    parts = s.split('-');
    if (parts.length === 3) return parts[0] + '-' + parts[1] + '-' + parts[2];
  }
  return s;
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.indexOf('-') !== -1 ? s.split('-') : s.split('/');
  if (parts.length !== 3) return 'FY21-22';
  var isSortableKey = s.indexOf('-') !== -1;
  var month = parseInt(parts[1], 10);
  var year = parseInt(isSortableKey ? parts[0] : parts[2], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
