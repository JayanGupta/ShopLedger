'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, sign, createHash } = require('node:crypto');
const oidc = require('../services/oidc');
const sessions = require('../services/sessions');
const issuer = 'https://identity.example.test';
const origin = 'https://shop.example.test';
const env = {
  NODE_ENV:'production', SHOPLEDGER_ORIGIN:origin, SHOPLEDGER_OIDC_ISSUER:issuer,
  SHOPLEDGER_OIDC_CLIENT_ID:'shop', SHOPLEDGER_OIDC_CLIENT_SECRET:'only-for-this-test',
  SHOPLEDGER_OIDC_OPERATORS:JSON.stringify([{sub:'approved',name:'operator1',role:'cashier'}])
};

test('production settings reject missing, partial, insecure or ambiguous identity configuration', () => {
  assert.throws(() => oidc.settings({NODE_ENV:'production',SHOPLEDGER_USERS:'[]'}));
  assert.throws(() => oidc.settings({SHOPLEDGER_OIDC_CLIENT_ID:'abc'}));
  assert.throws(() => oidc.settings({...env,SHOPLEDGER_ORIGIN:'http://shop.example.test'}));
  const duplicate = JSON.parse(env.SHOPLEDGER_OIDC_OPERATORS)[0];
  assert.throws(() => oidc.settings({...env,SHOPLEDGER_OIDC_OPERATORS:JSON.stringify([duplicate,duplicate])}));
  assert.equal(oidc.settings(env).operators.size,1);
});

test('single-use sign-ins and session rotation, logout, inactivity and absolute expiry', () => {
  let now = 0;
  const store = sessions.create(() => now);
  const flow = store.begin({state:'s'},'/');
  assert.equal(store.consume(flow).flow.state,'s');
  assert.equal(store.consume(flow),undefined);
  const stale = store.begin({},'/');
  now += 301000;
  assert.equal(store.consume(stale),undefined);
  const user = {actor:{name:'test'},expires:Infinity};
  const a = store.issue(user);
  const b = store.issue(user,a.token);
  assert.equal(store.get(a.token),undefined);
  store.revoke(b.token);
  assert.equal(store.get(b.token),undefined);
  const c = store.issue(user);
  now += 1800001;
  assert.equal(store.get(c.token),undefined);
  const d = store.issue(user);
  for (let i=0;i<31;i++) {
    now += 900000;
    store.touch(store.get(d.token));
  }
  now += 900000;
  assert.equal(store.get(d.token),undefined);
});

test('real OIDC client discovery, PKCE exchange and signed ID token validation', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa',{modulusLength:2048});
  const json = value => new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  let params, overrides, invalidSignature;
  async function transport(url, options) {
    if (url.toString() === issuer + '/.well-known/openid-configuration') return json({
      issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',jwks_uri:issuer+'/jwks',
      response_types_supported:['code'],id_token_signing_alg_values_supported:['RS256']
    });
    if (url.toString() === issuer + '/jwks') return json({keys:[{...publicKey.export({format:'jwk'}),kid:'one'}]});
    assert.equal(url.toString(),issuer+'/token');
    const form = new URLSearchParams(options.body);
    assert.equal(form.get('redirect_uri'),origin+'/auth/callback');
    assert.equal(createHash('sha256').update(form.get('code_verifier')).digest('base64url'),params.get('code_challenge'));
    const now = Math.floor(Date.now()/1000);
    const data = encode({alg:'RS256',kid:'one'})+'.'+encode({
      iss:issuer,sub:'approved',aud:'shop',iat:now,exp:now+600,nonce:params.get('nonce'),role:'manager',...overrides
    });
    const signature = sign('RSA-SHA256',Buffer.from(data),privateKey);
    if (invalidSignature) signature[0] ^= 1;
    return json({access_token:'test-only',token_type:'Bearer',id_token:data+'.'+signature.toString('base64url')});
  }
  const provider = oidc.provider(oidc.settings(env),transport);
  async function exchange(changes={},badState=false) {
    overrides = changes;
    const {url,flow} = await provider.begin();
    params = new URL(url).searchParams;
    assert.equal(params.get('code_challenge_method'),'S256');
    return provider.finish('?code=demo&state='+(badState?'wrong':flow.state),flow);
  }
  assert.deepEqual((await exchange()).actor,{name:'operator1',role:'cashier'});
  assert.equal(await exchange({sub:'unlisted'}),null);
  await assert.rejects(exchange({},true));
  for (const fields of [{iss:'https://wrong.example.test'},{nonce:'wrong'},{aud:'wrong'},{exp:1}])
    await assert.rejects(exchange(fields));
  invalidSignature = true;
  await assert.rejects(exchange());
});
