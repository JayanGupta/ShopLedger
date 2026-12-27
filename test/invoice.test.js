const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  { name: 'CHECKOUT MATCH: #1001 18% and 5% items, no coupon', coupon: '', items: [{name:'Tea',sku:'BEV-001',hsn:'0902',price:140,qty:2},{name:'Dal',sku:'GRN-002',hsn:'0713',price:165,qty:2}], invoice:{subtotal:610,discount:0,tax:66.9,total:676.9,rates:[18,5]}, checkout:{subtotal:610,discount:0,tax:66.9,total:676.9} },
  { name: 'CHECKOUT MATCH: #1002 SAVE10 coupon', coupon: 'SAVE10', items: [{name:'Rice',sku:'GRN-001',hsn:'1006',price:640,qty:1},{name:'Oil',sku:'OIL-001',hsn:'1512',price:190,qty:2}], invoice:{subtotal:1020,discount:102,tax:45.9,total:963.9,rates:[5,5]}, checkout:{subtotal:1020,discount:102,tax:45.9,total:963.9} },
  { name: 'CHECKOUT MATCH: #1004 SAVE10 coupon on Rs 2,240', coupon: 'SAVE10', items: [{name:'Oil',sku:'OIL-002',hsn:'1508',price:1120,qty:2}], invoice:{subtotal:2240,discount:150,tax:104.5,total:2194.5,rates:[5]}, checkout:{subtotal:2240,discount:150,tax:104.5,total:2194.5} },
  { name: 'CURRENT BEHAVIOUR: #1008 all 18%, no coupon', coupon: '', items: [{name:'Tea',sku:'BEV-001',hsn:'0902',price:140,qty:1},{name:'Sherbet',sku:'BEV-003',hsn:'2106',price:180,qty:2}], invoice:{subtotal:500,discount:0,tax:90,total:590,rates:[18,18]}, checkout:{subtotal:500,discount:0,tax:90,total:590} }
];

for (const fixture of cases) {
  test(fixture.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures({items:fixture.items,coupon:fixture.coupon});
    const checkoutFigures = pricing.computeTotals(fixture.items,fixture.coupon);
    assert.deepEqual({subtotal:invoiceFigures.subtotal,discount:invoiceFigures.discount,tax:invoiceFigures.tax,total:invoiceFigures.total,rates:invoiceFigures.rows.map(row=>row.gstPercent)},fixture.invoice);
    assert.deepEqual({subtotal:checkoutFigures.subtotal,discount:checkoutFigures.discount,tax:checkoutFigures.tax,total:checkoutFigures.total},fixture.checkout);
  });
}

for (const fixture of cases) {
  test('CORRECT BEHAVIOUR: ' + fixture.name.slice(fixture.name.indexOf(': ') + 2), () => {
    const expected = pricing.computeTotals(fixture.items, fixture.coupon);
    const actual = invoice.computeInvoiceFigures({items:fixture.items,coupon:fixture.coupon});
    assert.deepEqual({subtotal:actual.subtotal,discount:actual.discount,tax:actual.tax,cgst:actual.cgst,sgst:actual.sgst,total:actual.total,rates:actual.rows.map(row=>row.gstPercent)}, {subtotal:expected.subtotal,discount:expected.discount,tax:expected.tax,cgst:expected.cgst,sgst:expected.sgst,total:expected.total,rates:expected.lines.map(line=>line.gstPercent)});
  });
}
