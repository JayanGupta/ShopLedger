'use strict';
// Loopback-only test proxy and signing authority. No external tenant or network requests.
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const oidc = require('../services/oidc');

module.exports = function fixture(dir) {
  const origin = 'https://shop.example.test';
  const issuer = 'https://issuer.example.test';
  const client = 'browser-test';
  fs.copyFileSync(path.join(__dirname,'../data/demo.json'),path.join(dir,'shop.json'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  require('../repositories/connection').open();
  require('../repositories/connection').close();
  Object.assign(process.env,{
    SHOPLEDGER_DIR:dir,NODE_ENV:'production',SHOPLEDGER_ORIGIN:origin,
    SHOPLEDGER_OIDC_ISSUER:issuer,SHOPLEDGER_OIDC_CLIENT_ID:client,
    SHOPLEDGER_OIDC_CLIENT_SECRET:'browser-test-only',
    SHOPLEDGER_OIDC_OPERATORS:JSON.stringify([{sub:'fixture-user',name:'shop-test',role:'manager'}])
  });
  const {privateKey,publicKey} = crypto.generateKeyPairSync('rsa',{modulusLength:2048});
  const json = data => new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}});
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  let challenge;
  async function transport(url,options) {
    if (String(url) === issuer+'/.well-known/openid-configuration') return json({
      issuer,authorization_endpoint:issuer+'/login',token_endpoint:issuer+'/token',jwks_uri:issuer+'/keys',
      response_types_supported:['code'],id_token_signing_alg_values_supported:['RS256']
    });
    if (String(url) === issuer+'/keys') return json({keys:[{...publicKey.export({format:'jwk'}),kid:'fixture'}]});
    assert.equal(String(url),issuer+'/token');
    const body = new URLSearchParams(options.body);
    assert.equal(body.get('redirect_uri'),origin+'/auth/callback');
    assert.equal(body.get('code'),'test-code');
    assert.equal(crypto.createHash('sha256').update(body.get('code_verifier')).digest('base64url'),challenge.get('code_challenge'));
    const now = Math.floor(Date.now()/1000);
    const data = encode({alg:'RS256',kid:'fixture'})+'.'+encode({
      iss:issuer,aud:client,sub:'fixture-user',nonce:challenge.get('nonce'),iat:now,exp:now+600
    });
    return json({access_token:'fixture',token_type:'Bearer',
      id_token:data+'.'+crypto.sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')});
  }
  const createProvider = oidc.provider;
  oidc.provider = settings => {
    const provider = createProvider(settings,transport);
    return {
      async begin() {
        const attempt = await provider.begin();
        challenge = new URL(attempt.url).searchParams;
        return {...attempt,url:'/test-provider'};
      },
      finish:provider.finish
    };
  };
  const app = express();
  app.get('/test-provider',(req,res) => {
    res.redirect(303,'/auth/callback?code=test-code&state='+challenge.get('state'));
  });
  app.use((req,res,next) => {
    if (req.headers.origin === 'http://'+req.headers.host) req.headers.origin = origin;
    req.headers.host = new URL(origin).host;
    req.headers['x-forwarded-proto'] = 'https';
    next();
  });
  app.use(require('../server'));
  return app;
};
