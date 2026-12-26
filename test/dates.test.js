var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');

test('CURRENT BEHAVIOUR normalization preserves Indian display format', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR fiscal year changes on April 1', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('comparison keys respect calendar order and equivalent formats', function () {
  assert.ok(dates.sortKey('31/12/2021') < dates.sortKey('2022-01-01'));
  assert.equal(dates.sortKey('29/02/2024'), dates.sortKey('2024-02-29'));
});
