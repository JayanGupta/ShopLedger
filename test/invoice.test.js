"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const invoice = require("../lib/invoice");
const pricing = require("../lib/pricing");

// These line items mirror the fields routes/orders.js saves. It stores HSN but
// does not save gstRate, so the invoice currently falls back to 18%.
const cases = [
  {
    name: "order #1001 mixed 5% and 12% HSN items, no coupon",
    orderId: 1001,
    coupon: "",
    items: [
      { name: "Rice", price: 640, qty: 1, hsn: "1006" },
      { name: "Ghee", price: 450, qty: 1, hsn: "0405" },
    ],
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 },
    invoice: {
      subtotal: 1090,
      discount: 0,
      tax: 86,
      cgst: 43,
      sgst: 43,
      total: 1176,
      rates: [5, 12],
    },
  },
  {
    name: "order #1002 SAVE10 below cap",
    orderId: 1002,
    coupon: "SAVE10",
    items: [
      { name: "Rice", price: 640, qty: 1, hsn: "1006" },
      { name: "Ghee", price: 450, qty: 1, hsn: "0405" },
    ],
    checkout: { subtotal: 1090, discount: 109, tax: 77.4, total: 1058.4 },
    invoice: {
      subtotal: 1090,
      discount: 109,
      tax: 77.4,
      cgst: 38.7,
      sgst: 38.7,
      total: 1058.4,
      rates: [5, 12],
    },
  },
  {
    name: "order #1004 SAVE10 at ₹2,240 with cap",
    orderId: 1004,
    coupon: "SAVE10",
    items: [{ name: "Bulk rice", price: 1120, qty: 2, hsn: "1006" }],
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    invoice: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rates: [5],
    },
  },
  {
    name: "order #1008 all 18% HSN items, no coupon",
    orderId: 1008,
    coupon: "",
    items: [{ name: "Tea", price: 250, qty: 2, hsn: "0902" }],
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    invoice: {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rates: [18],
    },
  },
];

for (const scenario of cases) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const order = {
      id: scenario.orderId,
      coupon: scenario.coupon,
      items: scenario.items,
    };
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const printed = invoice.computeInvoiceFigures(order);

    assert.deepEqual(
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        total: checkout.total,
      },
      scenario.checkout,
    );
    assert.deepEqual(
      {
        subtotal: printed.subtotal,
        discount: printed.discount,
        tax: printed.tax,
        cgst: printed.cgst,
        sgst: printed.sgst,
        total: printed.total,
        rates: printed.rows.map((row) => row.gstPercent),
      },
      scenario.invoice,
    );
  });
}

test("INVOICE MATCHES CHECKOUT: HSN slabs and capped coupon are reflected before tax", () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const printed = invoice.computeInvoiceFigures({
      coupon: scenario.coupon,
      items: scenario.items,
    });

    assert.deepEqual(
      {
        subtotal: printed.subtotal,
        discount: printed.discount,
        tax: printed.tax,
        total: printed.total,
        rates: printed.rows.map((row) => row.gstPercent),
        lineTaxes: printed.rows.map((row) => row.lineTax),
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        total: checkout.total,
        rates: checkout.lines.map((line) => line.gstPercent),
        lineTaxes: checkout.lines.map((line) => line.tax),
      },
      `Invoice should match checkout for ${scenario.name}`,
    );
  }
});
