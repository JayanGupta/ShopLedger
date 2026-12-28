const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  [1001, [[140,2,'0902'],[165,2,'0713']], '', 676.90, [719.80,109.80,0]],
  [1002, [[640,1,'1006'],[190,2,'1512']], 'SAVE10', 963.90, [1083.24,183.60,120.36]],
  [1004, [[1120,2,'1508']], 'SAVE10', 2194.50, [2378.88,403.20,264.32]],
  [1008, [[140,1,'0902'],[180,2,'2106']], '', 590, [590,90,0]]
];
for (const [id, lines, coupon, expected, figures] of cases) {
  test((id === 1008 ? '' : 'CURRENT BEHAVIOUR: ') + 'invoice #' + id, () => {
    const items = lines.map(([price,qty,hsn]) => ({price,qty,hsn}));
    const bill = pricing.computeTotals(items, coupon);
    const inv = invoice.computeInvoiceFigures({items,coupon});
    assert.equal(bill.total, expected);
    assert.deepEqual([inv.total, inv.tax, inv.discount], figures);
  });
}
