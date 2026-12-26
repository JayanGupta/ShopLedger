// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Added for date-picker filtering (Vikram, Oct 2021)
// Return YYYY-MM-DD for chronological string comparison.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  var dayFirst = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  var year = iso ? iso[1] : dayFirst && dayFirst[3];
  var month = iso ? iso[2] : dayFirst && dayFirst[2];
  var day = iso ? iso[3] : dayFirst && dayFirst[1];
  if (!year) return '';
  var y = Number(year);
  var m = Number(month);
  var d = Number(day);
  var leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  var days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (m < 1 || m > 12 || d < 1 || d > days[m - 1]) return '';
  return year + '-' + month + '-' + day;
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.split('-');
  if (parts.length !== 3) return 'FY21-22';
  var month = parseInt(parts[1], 10);
  var year = parseInt(parts[0], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
