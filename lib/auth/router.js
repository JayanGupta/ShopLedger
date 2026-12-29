'use strict';

var crypto = require('crypto');
var express = require('express');
var rateLimit = require('express-rate-limit').rateLimit;
var doubleCsrf = require('csrf-csrf').doubleCsrf;
var sessionState = require('./sessionState');

function safeReturnPath(value) {
  if (typeof value !== 'string' || value[0] !== '/' || value[1] === '/' || value.indexOf('\\') !== -1) return '/';
  return value;
}

function hasAudience(aud, clientId) {
  return typeof aud === 'string' ? aud === clientId : Array.isArray(aud) && aud.indexOf(clientId) !== -1;
}

function verifiedIdentity(claims, config, expectedNonce, now) {
  if (!claims || typeof claims !== 'object' || claims.iss !== config.issuer || !hasAudience(claims.aud, config.clientId) ||
      !Number.isFinite(claims.exp) || claims.exp * 1000 <= now || claims.nonce !== expectedNonce ||
      (Array.isArray(claims.aud) && claims.aud.length > 1 && claims.azp !== config.clientId) ||
      typeof claims.sub !== 'string' || !claims.sub) {
    throw new Error('OIDC claims rejected');
  }
  var roles = config.roleMap[claims.sub] || [];
  return {
    subject: claims.sub,
    roles: roles.slice(),
    customerId: config.customerMap[claims.sub] || null
  };
}

function requireAuthenticated(req, res, next) {
  if (!req.auth) return res.status(401).json({ error: 'Authentication required' });
  return next();
}

function createAuthRouter(options) {
  var config = options.config;
  var provider = options.oidcProvider;
  var now = options.now || Date.now;
  var stateStore = options.sessionStateStore;
  var router = express.Router();
  var csrfCookieName = '__Host-shopledger.csrf';
  var csrf = doubleCsrf({
    getSecret: function (req) {
      if (!req.session || !req.session.csrfBindingSecret) throw new Error('CSRF session binding unavailable');
      return req.session.csrfBindingSecret;
    },
    getSessionIdentifier: function (req) {
      if (!req.sessionID) throw new Error('CSRF session identifier unavailable');
      return req.sessionID;
    },
    cookieName: csrfCookieName,
    cookieOptions: { httpOnly: true, secure: true, sameSite: 'lax', path: '/' },
    getCsrfTokenFromRequest: function (req) { return req.get('x-csrf-token'); }
  });

  var limiterOptions = {
    windowMs: config.loginRateWindowMs,
    limit: config.loginRateMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication requests' }
  };
  if (options.rateLimitStore) limiterOptions.store = options.rateLimitStore;
  var loginLimiter = rateLimit(limiterOptions);

  router.get('/login', loginLimiter, async function (req, res) {
    try {
      var transaction = await provider.begin();
      req.session.oidcTransaction = {
        state: transaction.state,
        nonce: transaction.nonce,
        codeVerifier: transaction.codeVerifier,
        returnTo: safeReturnPath(req.query.returnTo),
        createdAt: now()
      };
      res.set('Cache-Control', 'no-store');
      res.set('Referrer-Policy', 'no-referrer');
      return req.session.save(function (error) {
        if (error) return res.status(503).json({ error: 'Authentication unavailable' });
        return res.redirect(302, transaction.url);
      });
    } catch (_) {
      return res.status(503).json({ error: 'Authentication unavailable' });
    }
  });

  router.get('/callback', loginLimiter, async function (req, res) {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    try {
      var transaction = req.session && req.session.oidcTransaction;
      if (!transaction || !Number.isFinite(transaction.createdAt) || transaction.createdAt > now() ||
          now() - transaction.createdAt > 10 * 60 * 1000) {
        return res.status(400).json({ error: 'Authentication response rejected' });
      }
      delete req.session.oidcTransaction;
      var callbackUrl = new URL(req.originalUrl, config.publicBaseUrl).href;
      var claims = await provider.verifyCallback(callbackUrl, transaction);
      var identity = verifiedIdentity(claims, config, transaction.nonce, now());
      if (config.disabledSubjects[identity.subject]) return res.status(403).json({ error: 'Account unavailable' });
      var returnTo = safeReturnPath(transaction.returnTo);

      await new Promise(function (resolve, reject) {
        req.session.regenerate(function (error) { return error ? reject(error) : resolve(); });
      });
      req.session.auth = {
        subject: identity.subject,
        roles: identity.roles,
        customerId: identity.customerId,
        issuedAt: now(),
        absoluteExpiresAt: now() + config.absoluteTimeoutMs,
        authzEpoch: config.authzEpoch,
        authorizationVersion: sessionState.subjectAuthorizationVersion(config, identity.subject)
      };
      req.session.csrfBindingSecret = crypto.randomBytes(32).toString('base64url');
      csrf.generateCsrfToken(req, res, { overwrite: true });
      await stateStore.register(req.sessionID, {
        subject: identity.subject,
        authorizationVersion: req.session.auth.authorizationVersion,
        authzEpoch: config.authzEpoch,
        issuedAt: req.session.auth.issuedAt,
        absoluteExpiresAt: req.session.auth.absoluteExpiresAt
      });
      res.set('Cache-Control', 'no-store');
      res.set('Referrer-Policy', 'no-referrer');
      await new Promise(function (resolve, reject) {
        req.session.save(function (error) { return error ? reject(error) : resolve(); });
      });
      return res.redirect(303, returnTo);
    } catch (_) {
      return res.status(400).json({ error: 'Authentication response rejected' });
    }
  });

  router.get('/csrf', requireAuthenticated, function (req, res) {
    if (!req.session.csrfBindingSecret) req.session.csrfBindingSecret = crypto.randomBytes(32).toString('base64url');
    var token;
    try {
      token = csrf.generateCsrfToken(req, res);
    } catch (_) {
      return res.status(503).json({ error: 'CSRF token unavailable' });
    }
    res.set('Cache-Control', 'no-store');
    return res.json({ csrfToken: token });
  });

  router.get('/me', function (req, res) {
    if (!req.auth) return res.status(401).json({ error: 'Authentication required' });
    return res.json({ authenticated: true, roles: req.auth.roles.slice() });
  });

  router.post('/logout', requireAuthenticated, csrf.doubleCsrfProtection, async function (req, res) {
    var sessionId = req.sessionID;
    try {
      await stateStore.revoke(sessionId, Math.max(1, req.auth.absoluteExpiresAt - now()));
      await new Promise(function (resolve, reject) {
        req.session.destroy(function (error) { return error ? reject(error) : resolve(); });
      });
      res.clearCookie(config.sessionCookieName, { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
      res.clearCookie(csrfCookieName, { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
      return res.status(204).end();
    } catch (_) {
      return res.status(503).json({ error: 'Logout unavailable' });
    }
  });

  return { router: router, csrf: csrf };
}

function sessionIdentity(config, now, stateStore) {
  return async function (req, res, next) {
    var auth = req.session && req.session.auth;
    if (!auth) return next();
    var current = now();
    var validShape = Number.isFinite(auth.issuedAt) && Number.isFinite(auth.absoluteExpiresAt) &&
      Array.isArray(auth.roles) && typeof auth.subject === 'string' && auth.subject.length > 0 &&
      auth.authzEpoch === config.authzEpoch && auth.authorizationVersion === sessionState.subjectAuthorizationVersion(config, auth.subject) &&
      config.disabledSubjects[auth.subject] !== true;
    var accepted = false;
    try {
      if (validShape && stateStore) {
        accepted = await stateStore.checkAndTouch(req.sessionID, {
          subject: auth.subject,
          authorizationVersion: auth.authorizationVersion,
          authzEpoch: auth.authzEpoch,
          absoluteExpiresAt: auth.absoluteExpiresAt
        }, current, config.idleTimeoutMs);
      }
    } catch (_) {
      return res.status(503).json({ error: 'Authentication unavailable' });
    }
    if (!accepted) {
      try {
        await stateStore.revoke(req.sessionID, Math.max(1, Number.isFinite(auth.absoluteExpiresAt) ? auth.absoluteExpiresAt - current : config.absoluteTimeoutMs));
        await new Promise(function (resolve, reject) {
          req.session.destroy(function (error) { return error ? reject(error) : resolve(); });
        });
      } catch (_) {
        return res.status(503).json({ error: 'Authentication unavailable' });
      }
      res.clearCookie(config.sessionCookieName, { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
      req.auth = null;
      return next();
    }
    req.auth = { subject: auth.subject, roles: auth.roles.slice(), customerId: auth.customerId, absoluteExpiresAt: auth.absoluteExpiresAt };
    return next();
  };
}

exports.createAuthRouter = createAuthRouter;
exports.sessionIdentity = sessionIdentity;
exports.verifiedIdentity = verifiedIdentity;
