'use strict';

function requireAuthenticated(req, res, next) {
  if (!req.auth || typeof req.auth.subject !== 'string') return res.status(401).json({ error: 'Authentication required' });
  return next();
}

function requireRole() {
  var allowed = Array.prototype.slice.call(arguments);
  return function (req, res, next) {
    if (!req.auth || typeof req.auth.subject !== 'string') return res.status(401).json({ error: 'Authentication required' });
    if (!Array.isArray(req.auth.roles) || !allowed.some(function (role) { return req.auth.roles.indexOf(role) !== -1; })) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    return next();
  };
}

function hasAnyRole(req, roles) {
  return !!(req.auth && Array.isArray(req.auth.roles) && roles.some(function (role) { return req.auth.roles.indexOf(role) !== -1; }));
}

function isCustomerOwner(req, customerId) {
  return !!(req.auth && Number.isSafeInteger(req.auth.customerId) && req.auth.customerId > 0 && Number(customerId) === req.auth.customerId);
}

exports.requireAuthenticated = requireAuthenticated;
exports.requireRole = requireRole;
exports.hasAnyRole = hasAnyRole;
exports.isCustomerOwner = isCustomerOwner;
