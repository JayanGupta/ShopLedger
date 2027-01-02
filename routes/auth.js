'use strict';
const express = require('express');
const { parse, serialize } = require('cookie');
const access = require('../lib/access');
const oidc = require('../services/oidc');
const sessions = require('../services/sessions');
const enabled = require('../services/access').enabled;

const SESSION = '__Host-shopledger';
const FLOW = '__Host-shopledger-flow';
const attributes = { httpOnly:true, secure:true, sameSite:'lax', path:'/' };
function cookie(res, name, value, maxAge) {
  res.append('Set-Cookie', serialize(name,value,{...attributes,maxAge}));
}
function destination(path) {
  return typeof path === 'string' && /^\/orders\/\d+\/invoice$/.test(path) ? path : '/';
}
function message(res, status, text) {
  res.status(status).type('html').send('<!doctype html><title>ShopLedger sign in</title>' +
    '<main><h1>ShopLedger</h1><p>' + text + '</p><a href="/auth/login">Sign in</a></main>');
}

exports.router = function (settings, provider = oidc.provider(settings), store = sessions.create()) {
  const router = express.Router();
  // Trust a fixed HTTPS origin. The local listener is behind a TLS reverse proxy.
  router.use((req,res,next) => {
    if (req.get('Host') !== new URL(settings.origin).host || req.get('X-Forwarded-Proto') !== 'https')
      return res.status(400).send('Public HTTPS origin required');
    res.set('X-ShopLedger-Auth','oidc');
    res.set('Strict-Transport-Security','max-age=31536000');
    next();
  });
  router.get('/auth/login', async (req,res) => {
    try {
      const {url,flow} = await provider.begin();
      const id = store.begin(flow,destination(req.query.returnTo));
      cookie(res,FLOW,id,300);
      res.redirect(303,url);
    } catch {
      message(res,503,'Sign-in service unavailable. Please try again.');
    }
  });
  router.get('/auth/callback', async (req,res,next) => {
    const cookies = parse(req.headers.cookie || '');
    const attempt = store.consume(cookies[FLOW]);
    cookie(res,FLOW,'',0);
    if (!attempt) return message(res,400,'The sign-in request expired or was already used.');
    let identity;
    try {
      const query = new URL(req.originalUrl,settings.origin).search;
      identity = await provider.finish(query,attempt.flow);
    } catch {
      return message(res,401,'Sign-in could not be verified.');
    }
    try {
      if (!identity || !enabled(identity.actor)) return message(res,403,'This account has no ShopLedger access.');
      const session = store.issue(identity,cookies[SESSION]);
      cookie(res,SESSION,session.token,session.seconds);
      res.redirect(303,attempt.destination);
    } catch (err) { next(err); }
  });
  router.get('/auth/signed-out',(req,res) => message(res,200,'Signed out of ShopLedger. Your identity provider may still be signed in.'));
  router.use((req,res,next) => {
    const token = parse(req.headers.cookie || '')[SESSION];
    const session = store.get(token);
    if (!session) {
      if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html' || destination(req.path) !== '/'))
        return res.redirect(303,'/auth/login?returnTo=' + encodeURIComponent(destination(req.path)));
      return res.status(401).json({error:'Sign in required'});
    }
    if (!enabled(session.actor)) {
      store.revokeActor(session.actor.name);
      cookie(res,SESSION,'',0);
      res.set('X-ShopLedger-Revoked','1');
      return res.status(403).json({error:'Account disabled'});
    }
    if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
      if (req.get('Origin') !== settings.origin || req.get('X-CSRF-Token') !== session.csrf ||
          !req.is('application/json')) return res.status(403).json({error:'Invalid request verification'});
    }
    if (req.method === 'POST' && req.path === '/auth/logout') {
      store.revoke(token);
      cookie(res,SESSION,'',0);
      cookie(res,FLOW,'',0);
      res.set('Clear-Site-Data','"cache", "storage"');
      return res.json({ok:true});
    }
    store.touch(session);
    res.locals.csrfToken = session.csrf;
    access.authorize(session.actor,req,res,next);
  });
  return router;
};
