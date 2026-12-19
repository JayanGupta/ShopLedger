// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Stored dates and date-picker values share a sortable calendar key.
exports.normalizeDateKey = function (str) {
  if (typeof str !== 'string') return '';
  var key = str.trim();
  var stored = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(key);
  if (stored) key = stored[3] + '-' + pad2(stored[2]) + '-' + pad2(stored[1]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '';
  var date = new Date(key + 'T00:00:00.000Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) return '';
  return key;
};

exports.getFiscalYear = function (dateStr) {
  var key = exports.normalizeDateKey(dateStr);
  if (!key) return 'FY21-22';
  var month = Number(key.slice(5, 7));
  var year = Number(key.slice(0, 4));
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
