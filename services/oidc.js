'use strict';
const oidc = require('openid-client');

const keys = ['ISSUER', 'CLIENT_ID', 'CLIENT_SECRET', 'OPERATORS'];
const validName = /^[a-zA-Z0-9_.-]{1,64}$/;

exports.settings = function (env = process.env) {
  const prefix = 'SHOPLEDGER_OIDC_';
  if (!Object.keys(env).some(key => key.startsWith(prefix)) && !env.SHOPLEDGER_ORIGIN) {
    if (env.NODE_ENV === 'production') throw Error('Production requires ShopLedger OIDC settings');
    return null;
  }
  if (!env.SHOPLEDGER_ORIGIN || keys.some(k => !env[prefix+k]?.trim())) {
    throw Error('Incomplete ShopLedger OIDC configuration');
  }
  const issuer = new URL(env.SHOPLEDGER_OIDC_ISSUER);
  const origin = new URL(env.SHOPLEDGER_ORIGIN);
  for (const url of [issuer, origin]) {
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
      throw Error('OIDC requires HTTPS URLs without credentials, queries or fragments');
  }
  if (origin.pathname !== '/') throw Error('SHOPLEDGER_ORIGIN must be the public origin');
  let entries;
  try { entries = JSON.parse(env.SHOPLEDGER_OIDC_OPERATORS); }
  catch { throw Error('Invalid OIDC operator configuration'); }
  if (!Array.isArray(entries) || !entries.length) throw Error('Configure at least one OIDC operator');
  const operators = new Map();
  const names = new Set();
  for (const entry of entries) {
    const { sub, name, role } = entry || {};
    if (typeof sub !== 'string' || !sub.trim() || typeof name !== 'string' || !validName.test(name) ||
        name === 'system' || !['manager','cashier','accountant'].includes(role) ||
        names.has(name) || operators.has(sub)) throw Error('Invalid or duplicate OIDC operator');
    names.add(name);
    operators.set(sub, { name, role });
  }
  const method = env.SHOPLEDGER_OIDC_CLIENT_AUTH || 'client_secret_basic';
  if (!['client_secret_basic','client_secret_post'].includes(method)) throw Error('Invalid client authentication method');
  return {
    issuer, origin: origin.origin, clientId: env.SHOPLEDGER_OIDC_CLIENT_ID,
    secret: env.SHOPLEDGER_OIDC_CLIENT_SECRET, method, operators
  };
};

exports.provider = function (settings, transport) {
  const { issuer, origin, clientId, secret, method, operators } = settings;
  const callback = origin + '/auth/callback';
  let pending;
  let expires = 0;
  async function discover() {
    if (!pending || Date.now() >= expires) {
      const auth = method === 'client_secret_basic' ? oidc.ClientSecretBasic(secret) : oidc.ClientSecretPost(secret);
      const options = { timeout: 8, execute: [oidc.enableNonRepudiationChecks] };
      if (transport) options[oidc.customFetch] = transport;
      expires = Date.now() + 3600000;
      pending = oidc.discovery(issuer, clientId, {id_token_signed_response_alg:'RS256'}, auth, options)
        .then(config => {
          const metadata = config.serverMetadata();
          for (const endpoint of [metadata.authorization_endpoint,metadata.token_endpoint,metadata.jwks_uri]) {
            if (new URL(endpoint).protocol !== 'https:') throw Error('Invalid provider endpoint');
          }
          config.timeout = 8;
          return config;
        }).catch(error => { pending = undefined; throw error; });
    }
    return pending;
  }
  return {
    async begin() {
      const config = await discover();
      const verifier = oidc.randomPKCECodeVerifier();
      const state = oidc.randomState();
      const nonce = oidc.randomNonce();
      const url = oidc.buildAuthorizationUrl(config, {
        redirect_uri:callback, scope:'openid', response_type:'code', state, nonce,
        code_challenge:await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method:'S256'
      });
      return { url:url.href, flow:{ verifier, state, nonce } };
    },
    async finish(query, flow) {
      const url = new URL(callback);
      url.search = query;
      const tokens = await oidc.authorizationCodeGrant(await discover(), url, {
        expectedState:flow.state, expectedNonce:flow.nonce, pkceCodeVerifier:flow.verifier, idTokenExpected:true
      });
      const claims = tokens.claims();
      if (!claims || typeof claims.sub !== 'string' || claims.exp * 1000 <= Date.now()) return null;
      // The client checks the configured issuer, audience, signature and nonce.
      // Only administrator mappings grant access, never email or provider role claims.
      const actor = operators.get(claims.sub);
      return actor ? {actor, expires:claims.exp * 1000} : null;
    }
  };
};
