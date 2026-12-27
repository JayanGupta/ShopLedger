'use strict';
const { createHash, timingSafeEqual } = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');
const context = new AsyncLocalStorage();
const roles = ['manager', 'cashier', 'accountant'];

function accounts() {
  const users = JSON.parse(process.env.SHOPLEDGER_USERS || '[]');
  if (!Array.isArray(users) || users.some(u => !roles.includes(u.role) ||
    !/^[a-zA-Z0-9_.-]{1,64}$/.test(u.name || '') ||
    typeof u.password !== 'string' || u.password.length < 12) ||
    new Set(users.map(u => u.name)).size !== users.length) throw Error('Invalid SHOPLEDGER_USERS');
  if (process.env.NODE_ENV === 'production') throw Error('Production requires OIDC');
  if (!users.length && !['development','test'].includes(process.env.NODE_ENV))
    throw Error('Set up OIDC or explicitly select NODE_ENV=development for local use');
  return users;
}
function identify(users, header) {
  if (!users.length) return { name: require('node:os').userInfo().username, role: 'manager' };
  const digest = s => createHash('sha256').update(s).digest();
  const actual = digest(header || '');
  const match = users.find(u => timingSafeEqual(actual, digest('Basic ' +
    Buffer.from(u.name + ':' + u.password).toString('base64'))));
  return match && { name: match.name, role: match.role };
}
function allowed(role, method, path) {
  if (role === 'manager') return true;
  if (method === 'POST') return path === '/api/pricing/preview' ||
    (role === 'cashier' && (path === '/api/orders' || /^\/api\/customers\/\d+\/settle$/.test(path)));
  if (!['GET', 'HEAD'].includes(method)) return false;
  if (path.startsWith('/api/admin/')) return role === 'accountant' && path === '/api/admin/export';
  if (path.startsWith('/orders/')) return /^\/orders\/\d+\/invoice$/.test(path) && roles.includes(role);
  return roles.includes(role);
}
exports.current = () => context.getStore() || { name: 'system', role: 'system' };
exports.middleware = function (users = accounts(), enabled = () => true) {
  return function operatorAccess(req, res, next) {
    res.set('Cache-Control', 'no-store');
    const actor = identify(users, req.get('Authorization'));
    if (!actor) {
      res.set('WWW-Authenticate', 'Basic realm="ShopLedger"');
      return res.status(401).json({ error: 'Sign in required' });
    }
    if (!enabled(actor)) return res.status(403).json({ error: 'Account disabled' });
    if (req.method === 'POST' && (!req.is('application/json') || req.get('Sec-Fetch-Site') === 'cross-site')) {
      return res.status(415).json({ error: 'Same-origin JSON required' });
    }
    exports.authorize(actor, req, res, next);
  };
};

exports.authorize = function (actor, req, res, next) {
  if (res.locals) res.locals.actor = actor.name;
  const path = req.path.toLowerCase().replace(/\/$/, '');
  if (!allowed(actor.role, req.method, path)) return res.status(403).json({ error: 'Permission denied' });
  context.run(actor, next);
};
