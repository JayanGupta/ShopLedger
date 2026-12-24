// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Added for date-picker filtering (Vikram, Oct 2021)
// Accepts either DD/MM/YYYY or YYYY-MM-DD and normalizes for string comparison
// Return a sortable YYYY-MM-DD key for either supported date format.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  var local = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!iso && !local) return '';
  var year = Number(iso ? iso[1] : local[3]);
  var month = Number(iso ? iso[2] : local[2]);
  var day = Number(iso ? iso[3] : local[1]);
  var date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1000 || date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return year + '-' + pad2(month) + '-' + pad2(day);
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
