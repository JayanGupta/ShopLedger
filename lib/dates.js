// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

function parseDateParts(str) {
  if (!str) return null;
  var s = String(str).trim();
  var day;
  var month;
  var year;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    year = Number(s.slice(0, 4));
    month = Number(s.slice(5, 7));
    day = Number(s.slice(8, 10));
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    day = Number(s.slice(0, 2));
    month = Number(s.slice(3, 5));
    year = Number(s.slice(6, 10));
  } else {
    return null;
  }

  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  var daysInMonth = [31, (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : 28,
    31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > daysInMonth[month - 1]) return null;

  return { year: year, month: month, day: day };
}

// Accept DD/MM/YYYY storage dates and YYYY-MM-DD date-picker values, returning
// a canonical key whose lexicographic order is chronological.
exports.normalizeDateKey = function (str) {
  var parts = parseDateParts(str);
  if (!parts) return '';
  return String(parts.year).padStart(4, '0') + '-' + pad2(parts.month) + '-' + pad2(parts.day);
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  if (!s) return 'FY21-22';
  var month = parseInt(s.slice(5, 7), 10);
  var year = parseInt(s.slice(0, 4), 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
