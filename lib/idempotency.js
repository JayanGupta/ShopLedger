'use strict';
var crypto = require('node:crypto');
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    var out = Object.create(null);
    Object.keys(value).sort().forEach(function (key) { out[key] = canonical(value[key]); });
    return out;
  }
  return value;
}
function hash(value) { return crypto.createHash('sha256').update(value, 'utf8').digest('hex'); }
exports.prepare = function (req, operation, payload) {
  var key = req.get ? req.get('Idempotency-Key') : req.headers && req.headers['idempotency-key'];
  if (typeof key !== 'string' || key.length < 1 || key.length > 128 || key.trim() !== key || !/^[A-Za-z0-9._~-]+$/.test(key)) return { ok: false, error: 'A valid Idempotency-Key header is required (1-128 letters, numbers, dots, underscores, tildes, or hyphens)' };
  var subject = req.auth && req.auth.subject;
  if (typeof subject !== 'string' || !subject) return { ok: false, error: 'Authenticated subject is required' };
  return { ok: true, operation: operation, subject: subject, keyHash: hash(key), fingerprint: hash(operation + '\n' + subject + '\n' + JSON.stringify(canonical(payload))) };
};
exports.check = function (db, request) {
  var records = Array.isArray(db.idempotencyRecords) ? db.idempotencyRecords : [];
  var existing = records.find(function (record) { return record.operation === request.operation && record.subject === request.subject && record.keyHash === request.keyHash; });
  if (!existing) return null;
  if (existing.fingerprint !== request.fingerprint) return { commit: false, status: 409, error: 'Idempotency key was already used for a different request' };
  return { commit: false, replay: true, status: existing.status, body: structuredClone(existing.body) };
};
exports.record = function (db, request, status, body) {
  if (!Array.isArray(db.idempotencyRecords)) db.idempotencyRecords = [];
  db.idempotencyRecords.push({ operation: request.operation, subject: request.subject, keyHash: request.keyHash, fingerprint: request.fingerprint, status: status, body: structuredClone(body), createdAt: new Date().toISOString() });
};
