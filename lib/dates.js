// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Added for date-picker filtering (Vikram, Oct 2021)
// Accepts either DD/MM/YYYY or YYYY-MM-DD and normalizes to a sortable key
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  var year;
  var month;
  var day;

  if (p) {
    year = Number(p[1]);
    month = Number(p[2]);
    day = Number(p[3]);
  } else {
    p = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
    if (!p) return '';
    day = Number(p[1]);
    month = Number(p[2]);
    year = Number(p[3]);
  }

  var leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  var daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
    return '';
  }

  return ('0000' + year).slice(-4) + '-' + pad2(month) + '-' + pad2(day);
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.split('-');
  if (parts.length !== 3) return 'FY21-22';
  var year = parseInt(parts[0], 10);
  var month = parseInt(parts[1], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
