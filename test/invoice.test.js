const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function figures({ subtotal, discount, tax, total }, rows, lineTaxKey) {
  return {
    subtotal, discount, tax, total,
    rates: rows.map((row) => row.gstPercent),
    lineTax: rows.map((row) => row[lineTaxKey])
  };
}

test('CHECKOUT PARITY: #1001 mixed HSN slabs', () => {
  const order = {"items":[{"id":1,"name":"Item 1","price":640,"qty":1,"hsn":"1006"},{"id":2,"name":"Item 2","price":300,"qty":1,"hsn":"0405"}],"coupon":""};
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures(billed, billed.lines, 'tax'), {"subtotal":940,"discount":0,"tax":68,"total":1008,"rates":[5,12],"lineTax":[32,36]});
  assert.deepEqual(figures(printed, printed.rows, 'lineTax'), {"subtotal":940,"discount":0,"tax":68,"total":1008,"rates":[5,12],"lineTax":[32,36]});
});

test('CHECKOUT PARITY: #1002 SAVE10', () => {
  const order = {"items":[{"id":1,"name":"Item 1","price":600,"qty":1,"hsn":"1006"}],"coupon":"SAVE10"};
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures(billed, billed.lines, 'tax'), {"subtotal":600,"discount":60,"tax":27,"total":567,"rates":[5],"lineTax":[27]});
  assert.deepEqual(figures(printed, printed.rows, 'lineTax'), {"subtotal":600,"discount":60,"tax":27,"total":567,"rates":[5],"lineTax":[27]});
});

test('CHECKOUT PARITY: #1004 SAVE10 on INR 2240', () => {
  const order = {"items":[{"id":1,"name":"Item 1","price":2240,"qty":1,"hsn":"1006"}],"coupon":"SAVE10"};
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures(billed, billed.lines, 'tax'), {"subtotal":2240,"discount":150,"tax":104.5,"total":2194.5,"rates":[5],"lineTax":[104.5]});
  assert.deepEqual(figures(printed, printed.rows, 'lineTax'), {"subtotal":2240,"discount":150,"tax":104.5,"total":2194.5,"rates":[5],"lineTax":[104.5]});
});

test('CURRENT BEHAVIOUR: #1008 all 18% with no coupon', () => {
  const order = {"items":[{"id":1,"name":"Item 1","price":400,"qty":1,"hsn":"0902","gstRate":18},{"id":2,"name":"Item 2","price":300,"qty":1,"hsn":"0901"}],"coupon":""};
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures(billed, billed.lines, 'tax'), {"subtotal":700,"discount":0,"tax":126,"total":826,"rates":[18,18],"lineTax":[72,54]});
  assert.deepEqual(figures(printed, printed.rows, 'lineTax'), {"subtotal":700,"discount":0,"tax":126,"total":826,"rates":[18,18],"lineTax":[72,54]});
});

test('invoice matches checkout including the CGST and SGST split', () => {
  const items = [
    { id: 1, price: 640, qty: 1, hsn: '1006' },
    { id: 2, price: 1600, qty: 1, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const billed = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });

  assert.deepEqual(
    { ...figures(printed, printed.rows, 'lineTax'), cgst: printed.cgst, sgst: printed.sgst },
    { ...figures(billed, billed.lines, 'tax'), cgst: billed.cgst, sgst: billed.sgst }
  );
});

test('printable invoice displays checkout amounts for mixed GST with capped SAVE10', () => {
  const items = [
    { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
    { id: 2, name: 'Ghee', price: 800, qty: 2, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const billed = pricing.computeTotals(items, coupon);
  const html = invoice.render({ id: 1, items, coupon, total: billed.total });
  const money = (amount) => '₹' + amount.toFixed(2);
  const rows = Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g), ([, row]) =>
    Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g), ([, cell]) =>
      cell.replace(/<[^>]*>/g, '').trim()
    )
  );

  const lineRows = rows.filter((row) => row.length === 8);
  assert.deepEqual(
    lineRows.map((row) => row.slice(4)),
    billed.lines.map((line, index) => [
      money(items[index].price),
      line.gstPercent + '%',
      money(line.tax),
      money(line.gross)
    ])
  );

  const totals = new Map(rows.filter((row) => row.length === 2));
  assert.equal(totals.get('Gross Subtotal'), money(billed.subtotal));
  assert.equal(totals.get('Coupon Discount (SAVE10)'), '-' + money(billed.discount));
  assert.equal(totals.get('CGST + SGST (Total GST)'), money(billed.tax));
  assert.equal(totals.get('Invoice Total'), money(billed.total));
});
