// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

function localTimestamp(year, month, day, hour, minute, second, millisecond) {
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
  var date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(hour, minute, second, millisecond);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ||
      date.getHours() !== hour || date.getMinutes() !== minute || date.getSeconds() !== second) return null;
  return date.getTime();
}


// Parses stored DD/MM/YYYY dates, date-picker values, and ISO timestamps.
// Date-only upper bounds resolve to the end of that local calendar day.
exports.parseTimestamp = function (value, endOfDay) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value.getTime();
  var text = String(value).trim();
  var endHour = endOfDay ? 23 : 0;
  var endMinute = endOfDay ? 59 : 0;
  var endSecond = endOfDay ? 59 : 0;
  var endMillisecond = endOfDay ? 999 : 0;
  var match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (match) {
    var hour = match[4] == null ? endHour : Number(match[4]);
    var minute = match[5] == null ? endMinute : Number(match[5]);
    var second = match[6] == null ? endSecond : Number(match[6]);
    var millisecond = match[7] == null ? endMillisecond : Number((match[7] + '00').slice(0, 3));
    return localTimestamp(Number(match[3]), Number(match[2]), Number(match[1]), hour, minute, second, millisecond);
  }
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return localTimestamp(Number(match[1]), Number(match[2]), Number(match[3]), endHour, endMinute, endSecond, endMillisecond);
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    var timestamp = new Date(text).getTime();
    return isNaN(timestamp) ? null : timestamp;
  }
  return null;
};

// Added for date-picker filtering (Vikram, Oct 2021)
// Accepts either DD/MM/YYYY or YYYY-MM-DD and normalizes for string comparison
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  if (s.indexOf('-') !== -1) {
    // HTML5 input[type="date"] sends YYYY-MM-DD; convert to DD/MM/YYYY to match db.json
    var p = s.split('-');
    if (p.length === 3) {
      return p[2] + '/' + p[1] + '/' + p[0];
    }
  }
  return s;
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.split('/');
  if (parts.length !== 3) return 'FY21-22';
  var month = parseInt(parts[1], 10);
  var year = parseInt(parts[2], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
