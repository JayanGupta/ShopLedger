'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const oidc = require('../services/oidc');
const origin = 'https://shop.example.test';

test('production HTTP sign-in, CSRF, actor attribution, revocation and logout', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shop-auth-'));
  fs.copyFileSync(path.join(__dirname,'../data/demo.json'),path.join(dir,'shop.json'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  require('../repositories/connection').open();
  require('../repositories/connection').close();
  Object.assign(process.env,{
    SHOPLEDGER_DIR:dir, NODE_ENV:'production', SHOPLEDGER_ORIGIN:origin,
    SHOPLEDGER_OIDC_ISSUER:'https://id.example.test',SHOPLEDGER_OIDC_CLIENT_ID:'test',
    SHOPLEDGER_OIDC_CLIENT_SECRET:'test',SHOPLEDGER_OIDC_CLIENT_AUTH:'client_secret_basic',
    SHOPLEDGER_OIDC_OPERATORS:'[{"sub":"a","name":"operator1","role":"cashier"}]'
  });
  t.mock.method(oidc,'provider', settings => ({
    async begin() { return {url:'https://id.example.test/login',flow:{state:'test'}}; },
    async finish(query,flow) {
      assert.equal(flow.state,'test');
      if (query !== '?code=test') return null;
      return {actor:settings.operators.get('a'),expires:Date.now()+600000};
    }
  }));
  const app = require('../server');
  const server = app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(() => {
    server.close();
    require('../repositories/connection').close();
    fs.rmSync(dir,{recursive:true});
  });
  function send(url,cookie='',body,extra={}) {
    const headers = {Host:'shop.example.test','X-Forwarded-Proto':'https',Cookie:cookie,...extra};
    if (body) headers['Content-Type']='application/json';
    return new Promise((resolve,reject) => {
      const req = http.request({host:'127.0.0.1',port:server.address().port,path:url,
        method:body?'POST':'GET',headers}, res => {
        let text='';
        res.on('data',chunk => { text+=chunk; });
        res.on('end',() => resolve({status:res.statusCode,headers:res.headers,text}));
      });
      req.on('error',reject);
      req.end(body && JSON.stringify(body));
    });
  }
  async function login() {
    const start = await send('/auth/login?returnTo=https://other.example.test');
    assert.equal(start.status,303);
    const flow = start.headers['set-cookie'][0].split(';')[0];
    const finish = await send('/auth/callback?code=test',flow);
    assert.equal(finish.headers.location,'/');
    assert.equal((await send('/auth/callback?code=test',flow)).status,400);
    const raw = finish.headers['set-cookie'].find(v=>v.startsWith('__Host-shopledger='));
    for (const flag of ['Secure','HttpOnly','Path=/','SameSite=Lax']) assert.ok(raw.includes(flag));
    return raw.split(';')[0];
  }
  assert.equal((await send('/api/me','',null,{'X-Forwarded-Proto':'http'})).status,400);
  assert.equal((await send('/api/me','',null,{Host:'unconfigured.example.test'})).status,400);
  assert.equal((await send('/api/me','',null,{'X-Forwarded-Proto':'https,http'})).status,400);
  assert.equal((await send('/api/me','',null,{Authorization:'Basic aaaa'})).status,401);
  assert.equal((await send('/orders/1001/invoice')).status,303);
  assert.equal((await send('/auth/callback?code=test')).status,400);
  const token = await login();
  const me = JSON.parse((await send('/api/me',token)).text);
  assert.equal(me.role,'cashier');
  assert.ok(me.csrfToken);
  const verified = {Origin:origin,'X-CSRF-Token':me.csrfToken};
  const body = {items:[{id:1,qty:1}]};
  assert.equal((await send('/api/orders',token,body)).status,403);
  assert.equal((await send('/api/orders',token,body,{...verified,Origin:'https://other.example.test'})).status,403);
  assert.equal((await send('/api/orders',token,body,{...verified,'X-CSRF-Token':'invalid'})).status,403);
  const missing = await send('/api/orders',token,body,verified);
  assert.equal(missing.status,400);
  assert.match(missing.text,/Idempotency-Key/);
  assert.equal((await send('/api/orders',token,body,{...verified,'Idempotency-Key':'bad key'})).status,400);
  assert.equal((await send('/api/customers/1/settle',token,{amount:1},verified)).status,400);
  assert.equal((await send('/api/pricing/preview',token,body,verified)).status,200);
  const headers = {...verified,'Idempotency-Key':'checkout-1'};
  const placed = await send('/api/orders',token,body,headers);
  assert.equal(placed.status,201);
  assert.equal((await send('/api/orders',token,body,headers)).text,placed.text);
  assert.equal((await send('/api/orders',token,{...body,customer:'Different'},headers)).status,409);
  assert.equal((await send('/orders/1001/invoice',token)).status,200);
  assert.equal((await send('/api/orders/1001/cancel',token,{},verified)).status,403);
  assert.equal((await send('/api/admin/export',token)).status,403);
  assert.equal((await send('/auth/logout',token,{})).status,403);
  assert.equal((await send('/auth/logout',token,{},verified)).status,200);
  assert.equal((await send('/api/me',token)).status,401);
  const second = await login();
  const otherDevice = await login();
  const db = require('../repositories/connection').open();
  assert.equal(db.prepare('SELECT count(*) n FROM orders').get().n,1);
  assert.equal(db.prepare('SELECT subject FROM users JOIN audit_events ON actor_id=users.id').get().subject,'operator1');
  db.exec('UPDATE users SET active=0');
  assert.equal((await send('/api/me',second)).status,403);
  assert.equal((await send('/api/me',second)).status,401);
  db.exec('UPDATE users SET active=1');
  assert.equal((await send('/api/me',otherDevice)).status,401);
});
