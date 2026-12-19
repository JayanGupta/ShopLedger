const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeDateKey, getFiscalYear } = require('../lib/dates');

test('CURRENT BEHAVIOUR: date normalization returns day-first comparison keys', () => {
  assert.equal(normalizeDateKey(' 2022-01-05 '), '05/01/2022');
  assert.equal(normalizeDateKey('28/12/2021'), '28/12/2021');
});

test('CURRENT BEHAVIOUR: fiscal year changes on April 1 for either date format', () => {
  assert.equal(getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(getFiscalYear('2022-03-31'), 'FY21-22');
  assert.equal(getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(getFiscalYear('2022-04-01'), 'FY22-23');
  assert.equal(getFiscalYear(''), 'FY21-22');
});

test('EXPECTED BEHAVIOUR: fiscal year remains April through March for both date formats', () => {
  for (const date of ['01/04/2023', '2023-04-01', '31/03/2024', '2024-03-31']) {
    assert.equal(getFiscalYear(date), 'FY23-24');
  }
  assert.equal(getFiscalYear('2024-04-01'), 'FY24-25');
});

test('EXPECTED BEHAVIOUR: chronological keys reject impossible dates and accept leap days', () => {
  const { chronologicalDateKey } = require('../lib/dates');

  assert.equal(chronologicalDateKey('29/02/2024'), '20240229');
  assert.equal(chronologicalDateKey('2024-02-29'), '20240229');
  for (const date of ['2023-02-29', '31/04/2024', '2024-13-01', 'bad-date', undefined]) {
    assert.equal(chronologicalDateKey(date), '');
  }
});
