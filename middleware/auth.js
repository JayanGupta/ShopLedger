var crypto = require('crypto');

function constantTimeEqual(supplied, expected) {
  if (typeof supplied !== 'string' || typeof expected !== 'string') return false;
  var a = Buffer.from(supplied);
  var b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function unavailable(res) {
  return res.status(503).json({ error: 'API credentials are not configured' });
}

exports.requireApiKey = function (req, res, next) {
  var apiKey = process.env.API_KEY || '';
  var adminKey = process.env.ADMIN_KEY || '';
  if (!apiKey && !adminKey) return unavailable(res);

  if (adminKey && constantTimeEqual(req.get('x-admin-key'), adminKey)) {
    req.authRole = 'admin';
    return next();
  }
  if (apiKey && constantTimeEqual(req.get('x-api-key'), apiKey)) {
    req.authRole = 'staff';
    return next();
  }
  return res.status(401).json({ error: 'A valid API key is required' });
};

exports.requireAdminKey = function (req, res, next) {
  var adminKey = process.env.ADMIN_KEY || '';
  if (!adminKey) return unavailable(res);
  if (!constantTimeEqual(req.get('x-admin-key'), adminKey)) {
    return res.status(403).json({ error: 'Administrator access is required' });
  }
  req.authRole = 'admin';
  return next();
};

exports.requireAdminForKhata = function (req, res, next) {
  var body = req.body || {};
  if (typeof body.paymentMode === 'string' && body.paymentMode.toLowerCase() === 'khata') {
    return exports.requireAdminKey(req, res, next);
  }
  return next();
};