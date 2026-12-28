const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  [1001, [[140,2,'0902'],[165,2,'0713']], '', 676.90, [676.90,66.90,0]],
  [1002, [[640,1,'1006'],[190,2,'1512']], 'SAVE10', 963.90, [963.90,45.90,102]],
  [1004, [[1120,2,'1508']], 'SAVE10', 2194.50, [2194.50,104.50,150]],
  [1008, [[140,1,'0902'],[180,2,'2106']], '', 590, [590,90,0]]
];
for (const [id, lines, coupon, expected, figures] of cases) {
  test('invoice #' + id, () => {
    const items = lines.map(([price,qty,hsn]) => ({price,qty,hsn}));
    const bill = pricing.computeTotals(items, coupon);
    const inv = invoice.computeInvoiceFigures({items,coupon});
    assert.equal(bill.total, expected);
    for (const field of ['subtotal','discount','tax','cgst','sgst','total']) {
      assert.equal(inv[field], bill[field], field);
    }
    assert.deepEqual(inv.rows.map(r => [r.gstPercent,r.lineTax]), bill.lines.map(l => [l.gstPercent,l.tax]));
    assert.deepEqual([inv.total, inv.tax, inv.discount], figures);
  });
}
