// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Parse stored DD/MM/YYYY and HTML date-picker YYYY-MM-DD dates.
exports.parse = function (value) {
  if (!value) return null;
  var s = String(value).trim();
  var match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  var year;
  var month;
  var day;

  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (!match) return null;
    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  }

  var date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
};

// Keep a sortable YYYY-MM-DD key for callers that need one.
exports.normalizeDateKey = function (value) {
  var date = exports.parse(value);
  if (!date) return '';
  return date.getUTCFullYear() + '-' + pad2(date.getUTCMonth() + 1) + '-' + pad2(date.getUTCDate());
};

exports.getFiscalYear = function (dateStr) {
  var date = exports.parse(dateStr);
  if (!date) return 'FY21-22';
  var month = date.getUTCMonth() + 1;
  var year = date.getUTCFullYear();
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
