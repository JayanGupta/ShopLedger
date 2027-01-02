'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const connection = require('../repositories/connection');
const orders = require('../services/orders');
const customers = require('../services/customers');
const shop = require('../repositories/shop');
const {run, inspect} = require('../scripts/maintenance');

test('isolated restore retains retry history, invoices and safe cancellation', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'sl-recovery-'));
  t.after(() => {
    connection.close();
    fs.rmSync(root,{recursive:true});
  });
  const source = path.join(root,'original');
  const target = path.join(root,'restored');
  process.env.NODE_ENV = 'test';
  process.env.SHOPLEDGER_DIR = source;
  const identity = {name:'exercise',role:'manager'};
  const sale = {identity, path:'/api/orders', token:'sale',success:201,
    body:{items:[{id:1,qty:2}],customerId:1,paymentMode:'khata'}};
  const payment = {identity, path:'/api/customers/1/settle', token:'payment',success:201,
    body:{amount:'10.25'}};
  const order = orders.placeOrder(sale);
  const receipt = customers.recordSettlement(1,payment);
  const before = shop.read();
  const html = orders.printInvoice(order.value.id);
  await run(source,true);
  connection.close();

  const folder = path.join(source,'backups');
  const file = fs.readdirSync(folder).find(name=>name.endsWith('.sqlite'));
  fs.mkdirSync(target);
  fs.copyFileSync(path.join(folder,file),path.join(target,'shop.sqlite'));
  process.env.NODE_ENV = 'production';
  process.env.SHOPLEDGER_DIR = target;
  assert.deepEqual(orders.placeOrder(sale),order);
  assert.deepEqual(customers.recordSettlement(1,payment),receipt);
  assert.deepEqual(shop.read(),before);
  assert.equal(orders.printInvoice(order.value.id),html);
  const cancel = {identity,path:'/api/orders/1001/cancel',token:'cancel',success:200,body:{}};
  assert.throws(()=>orders.cancelOrder(order.value.id,{...cancel,token:undefined}),/Idempotency-Key/);
  const cancelled = orders.cancelOrder(order.value.id,cancel);
  assert.deepEqual(orders.cancelOrder(order.value.id,cancel),cancelled);
  assert.equal(shop.read().products[0].stock,20);
  assert.equal(customers.list().customers[0].balance,-10.25);
  assert.equal(shop.read().auditLog.length,3);
  connection.close();
  inspect(path.join(target,'shop.sqlite'));
  process.env.SHOPLEDGER_DIR = source;
  assert.deepEqual(shop.read(),before);
});
