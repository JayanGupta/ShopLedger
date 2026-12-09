// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Normalize stored dates and date-picker values to a sortable calendar key.
exports.normalizeDateKey = function (str) {
  if (typeof str !== 'string') return null;
  var value = str.trim();
  var iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  var parts = iso ?? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!parts) return null;
  var year = iso ? parts[1] : parts[3];
  var day = iso ? parts[3] : parts[1];
  if (year === '0000') return null;
  var key = year + '-' + pad2(parts[2]) + '-' + pad2(day);
  var date = new Date(key + 'T00:00:00Z');
  // Date can roll an impossible day into the next month.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) {
    return null;
  }
  return key;
};

exports.getFiscalYear = function (dateStr) {
  var key = exports.normalizeDateKey(dateStr);
  if (!key) return 'FY21-22';
  var parts = key.split('-');
  var year = Number(parts[0]);
  var month = Number(parts[1]);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
