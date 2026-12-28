// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Accepts either DD/MM/YYYY (db.json) or YYYY-MM-DD (HTML5 input[type="date"])
// and returns a YYYY-MM-DD key, so string comparison follows the calendar.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var p = s.indexOf('-') !== -1 ? s.split('-') : s.split('/');
  if (p.length !== 3) return '';
  var y = p[0].trim(), m = p[1].trim(), d = p[2].trim();
  if (s.indexOf('-') === -1) {
    // DD/MM/YYYY
    var tmp = d; d = y; y = tmp;
  }
  return y + '-' + pad2(parseInt(m, 10)) + '-' + pad2(parseInt(d, 10));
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
