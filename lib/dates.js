// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// ISO calendar key sorts chronologically without changing the stored display date.
// Both the legacy DD/MM/YYYY form and the HTML date input are supported.
exports.normalizeDateKey = function (str) {
  if (typeof str !== 'string') return '';

  var s = str.trim();
  var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  var indian = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (!iso && !indian) return '';

  var year = Number(iso ? iso[1] : indian[3]);
  var month = Number(iso ? iso[2] : indian[2]);
  var day = Number(iso ? iso[3] : indian[1]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return '';

  var leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  var daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > daysInMonth[month - 1]) return '';
  return (iso ? iso[1] : indian[3]) + '-' + pad2(month) + '-' + pad2(day);
};

exports.getFiscalYear = function (dateStr) {
  var key = exports.normalizeDateKey(dateStr);
  if (!key) return 'FY21-22';
  var parts = key.split('-');
  var month = Number(parts[1]);
  var year = Number(parts[0]);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
