'use strict';

var ROLES = ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'];

function fail(name) {
  throw new Error('Invalid authentication configuration: ' + name);
}

function required(env, name) {
  var value = env[name];
  if (typeof value !== 'string' || !value.trim()) fail(name);
  return value.trim();
}

function positiveInteger(env, name, fallback) {
  var raw = env[name] === undefined || env[name] === '' ? String(fallback) : env[name];
  var value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) fail(name);
  return value;
}

function parseObject(env, name) {
  var raw = required(env, name);
  var result;
  try {
    result = JSON.parse(raw);
  } catch (_) {
    fail(name);
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) fail(name);
  return result;
}

function parseStringMap(env, name) {
  var input = env[name] === undefined || env[name] === '' ? {} : JSON.parse(env[name]);
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(name);
  var output = Object.create(null);
  Object.keys(input).forEach(function (subject) {
    if (!subject || subject === '*' || typeof input[subject] !== 'string' || !input[subject].trim()) fail(name);
    output[subject] = input[subject].trim();
  });
  return output;
}

function parseDisabledMap(env) {
  var input = env.SHOPLEDGER_DISABLED_SUBJECTS_JSON === undefined || env.SHOPLEDGER_DISABLED_SUBJECTS_JSON === '' ? {} : JSON.parse(env.SHOPLEDGER_DISABLED_SUBJECTS_JSON);
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('SHOPLEDGER_DISABLED_SUBJECTS_JSON');
  var output = Object.create(null);
  Object.keys(input).forEach(function (subject) {
    if (!subject || subject === '*' || input[subject] !== true) fail('SHOPLEDGER_DISABLED_SUBJECTS_JSON');
    output[subject] = true;
  });
  return output;
}

var WEAK_SESSION_SECRETS = new Set(['changeme', 'change-me', 'password', 'secret', 'your-secret', 'replace-me', 'placeholder', 'test', 'development']);

function validateSessionSecret(value) {
  var bytes = Buffer.from(value, 'utf8');
  var predictable = false;
  for (var period = 1; period <= 16 && period < value.length; period += 1) {
    var repeats = true;
    for (var index = period; index < value.length; index += 1) {
      if (value[index] !== value[index % period]) { repeats = false; break; }
    }
    if (repeats) { predictable = true; break; }
  }
  if (bytes.length < 32 || WEAK_SESSION_SECRETS.has(value.toLowerCase()) || /^(.)\1+$/.test(value) ||
      predictable || /^\d+$/.test(value) || /^(?:your|example|sample|default|placeholder|replace|change)[-_ ]/i.test(value) ||
      /^(?:change-me|replace-me|placeholder|password|secret)+$/i.test(value) ||
      /^(?:0123456789){2,}\d*$/i.test(value) || /^(?:abcdefghijklmnopqrstuvwxyz){2,}[a-z]*$/i.test(value) ||
      /^(?:qwerty){2,}[a-z]*$/i.test(value)) fail('SESSION_SECRET');
}

function loadAuthConfig(env) {
  env = env || process.env;
  var nodeEnv = required(env, 'NODE_ENV');
  if (['development', 'test', 'production'].indexOf(nodeEnv) === -1) fail('NODE_ENV');

  var issuer = required(env, 'GOOGLE_OIDC_ISSUER');
  if (issuer !== 'https://accounts.google.com') fail('GOOGLE_OIDC_ISSUER');

  var clientId = required(env, 'GOOGLE_OIDC_CLIENT_ID');
  var clientSecret = required(env, 'GOOGLE_OIDC_CLIENT_SECRET');
  var publicUrl;
  var redirectUrl;
  try {
    publicUrl = new URL(required(env, 'PUBLIC_BASE_URL'));
    redirectUrl = new URL(required(env, 'GOOGLE_OIDC_REDIRECT_URI'));
  } catch (_) {
    fail('PUBLIC_BASE_URL or GOOGLE_OIDC_REDIRECT_URI');
  }
  if (!['http:', 'https:'].includes(publicUrl.protocol) || publicUrl.username || publicUrl.password ||
      publicUrl.pathname !== '/' || publicUrl.search || publicUrl.hash) {
    fail('PUBLIC_BASE_URL');
  }
  if (redirectUrl.origin !== publicUrl.origin || redirectUrl.pathname !== '/auth/callback' || redirectUrl.username ||
      redirectUrl.password || redirectUrl.search || redirectUrl.hash) {
    fail('GOOGLE_OIDC_REDIRECT_URI');
  }
  if (nodeEnv === 'production' && (publicUrl.protocol !== 'https:' || redirectUrl.protocol !== 'https:')) {
    fail('PUBLIC_BASE_URL');
  }

  var scopes = required(env, 'GOOGLE_OIDC_SCOPES').split(/\s+/).filter(Boolean);
  if (scopes.length !== 3 || ['openid', 'email', 'profile'].some(function (scope) { return scopes.indexOf(scope) === -1; })) {
    fail('GOOGLE_OIDC_SCOPES');
  }

  var roleMapInput = parseObject(env, 'SHOPLEDGER_ROLE_MAP_JSON');
  var roleMap = Object.create(null);
  Object.keys(roleMapInput).forEach(function (subject) {
    var roles = roleMapInput[subject];
    if (!subject || subject === '*' || !Array.isArray(roles) || roles.some(function (role) { return ROLES.indexOf(role) === -1; })) {
      fail('SHOPLEDGER_ROLE_MAP_JSON');
    }
    roleMap[subject] = Array.from(new Set(roles));
  });

  var customerMapInput = parseObject(env, 'SHOPLEDGER_CUSTOMER_MAP_JSON');
  var customerMap = Object.create(null);
  Object.keys(customerMapInput).forEach(function (subject) {
    var customerId = customerMapInput[subject];
    if (!subject || !Number.isSafeInteger(customerId) || customerId < 1 || !roleMap[subject] || roleMap[subject].indexOf('Customer') === -1) {
      fail('SHOPLEDGER_CUSTOMER_MAP_JSON');
    }
    customerMap[subject] = customerId;
  });

  var sessionSecret = required(env, 'SESSION_SECRET');
  validateSessionSecret(sessionSecret);
  var subjectAuthorizationVersions;
  var disabledSubjects;
  try {
    subjectAuthorizationVersions = parseStringMap(env, 'SHOPLEDGER_SUBJECT_AUTHZ_VERSIONS_JSON');
    disabledSubjects = parseDisabledMap(env);
  } catch (_) {
    fail('subject authorization mapping');
  }
  var sessionDriver = required(env, 'SESSION_STORE_DRIVER');
  if (sessionDriver !== 'memory' && sessionDriver !== 'redis') fail('SESSION_STORE_DRIVER');
  var redisUrl = env.REDIS_URL ? env.REDIS_URL.trim() : '';
  if (sessionDriver === 'redis') {
    var parsedRedisUrl;
    try { parsedRedisUrl = new URL(required(env, 'REDIS_URL')); } catch (_) { fail('REDIS_URL'); }
    if (!['redis:', 'rediss:'].includes(parsedRedisUrl.protocol)) fail('REDIS_URL');
    if (nodeEnv === 'production' && parsedRedisUrl.protocol !== 'rediss:') fail('REDIS_URL');
  }
  if (nodeEnv === 'production' && sessionDriver !== 'redis') fail('SESSION_STORE_DRIVER');

  var trustProxyHops = env.TRUST_PROXY_HOPS === undefined || env.TRUST_PROXY_HOPS === '' ? 0 : Number(env.TRUST_PROXY_HOPS);
  if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) fail('TRUST_PROXY_HOPS');

  var sessionCookieName = required(env, 'SESSION_COOKIE_NAME');
  if (!/^__Host-[A-Za-z0-9._-]+$/.test(sessionCookieName) || sessionCookieName === '__Host-shopledger.csrf') {
    fail('SESSION_COOKIE_NAME');
  }

  return {
    nodeEnv: nodeEnv,
    port: positiveInteger(env, 'PORT', 3000),
    issuer: issuer,
    clientId: clientId,
    clientSecret: clientSecret,
    publicBaseUrl: publicUrl.origin,
    redirectUri: redirectUrl.href,
    scopes: scopes.join(' '),
    roleMap: roleMap,
    customerMap: customerMap,
    subjectAuthorizationVersions: subjectAuthorizationVersions,
    disabledSubjects: disabledSubjects,
    sessionSecret: sessionSecret,
    sessionDriver: sessionDriver,
    redisUrl: redisUrl,
    sessionCookieName: sessionCookieName,
    idleTimeoutMs: positiveInteger(env, 'SESSION_IDLE_TIMEOUT_MS', 1800000),
    absoluteTimeoutMs: positiveInteger(env, 'SESSION_ABSOLUTE_TIMEOUT_MS', 28800000),
    trustProxyHops: trustProxyHops,
    loginRateWindowMs: positiveInteger(env, 'LOGIN_RATE_WINDOW_MS', 900000),
    loginRateMax: positiveInteger(env, 'LOGIN_RATE_MAX', 10),
    authzEpoch: required(env, 'AUTHZ_EPOCH')
  };
}

exports.ROLES = ROLES;
exports.loadAuthConfig = loadAuthConfig;
