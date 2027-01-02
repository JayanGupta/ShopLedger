const test = require('node:test');
const assert = require('node:assert/strict');
const { computeTotals } = require('../lib/pricing');
const { paise } = require('../lib/money');
const dates = require('../lib/dates');

test('fractional discounts, tax and split reconcile to the paise', () => {
  for (const price of [0.10, 1.10, 2.35, 100.01, 999.99]) {
    const items = ['1006','0405','0902'].map(hsn => ({price, hsn, qty:1}));
    const total = computeTotals(items,'WELCOME');
    for (const [line, key] of [['discount','discount'], ['tax','tax'], ['net','total']]) {
      assert.equal(total.lines.reduce((n,l) => n + paise(l[line]), 0), paise(total[key]));
    }
    assert.equal(paise(total.cgst) + paise(total.sgst), paise(total.tax));
  }
});
test('local midnight changes fiscal year irrespective of server timezone', () => {
  const before = dates.today(new Date('2026-03-31T18:29:59Z'));
  const after = dates.today(new Date('2026-03-31T18:30:00Z'));
  assert.equal(before,'31/03/2026');
  assert.equal(after,'01/04/2026');
  assert.equal(dates.getFiscalYear(after),'FY26-27');
});
