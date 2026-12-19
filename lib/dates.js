// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  var dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day;
}

// Added for date-picker filtering (Vikram, Oct 2021)
// Accepts either DD/MM/YYYY or YYYY-MM-DD and normalizes to sortable YYYY-MM-DD; returns '' if invalid.
exports.normalizeDateKey = function (str) {
  if (typeof str !== 'string') return '';
  var s = str.trim();
  if (!s) return '';
  // Year-first keys sort chronologically for both stored dates and date-picker input.
  var dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dmy) {
    var d1 = Number(dmy[1]);
    var m1 = Number(dmy[2]);
    var y1 = Number(dmy[3]);
    return isValidCalendarDate(y1, m1, d1) ? y1 + '-' + pad2(m1) + '-' + pad2(d1) : '';
  }
  var ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (ymd) {
    var y2 = Number(ymd[1]);
    var m2 = Number(ymd[2]);
    var d2 = Number(ymd[3]);
    return isValidCalendarDate(y2, m2, d2) ? y2 + '-' + pad2(m2) + '-' + pad2(d2) : '';
  }
  return '';
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  if (!s) return 'FY21-22';
  var parts = s.split('-');
  var month = parseInt(parts[1], 10);
  var year = parseInt(parts[0], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
