// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Added for date-picker filtering (Vikram, Oct 2021)
// Accepts either DD/MM/YYYY or YYYY-MM-DD and returns YYYY-MM-DD, which sorts correctly as a string
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var p = s.split('/');
  if (p.length === 3) {
    return p[2] + '-' + pad2(p[1]) + '-' + pad2(p[0]);
  }
  return s;
};
