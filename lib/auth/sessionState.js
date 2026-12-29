'use strict';

var crypto = require('crypto');

function subjectAuthorizationVersion(config, subject) {
  var roles = config.roleMap[subject] || [];
  var customerId = config.customerMap[subject] || null;
  var enabled = config.disabledSubjects[subject] !== true;
  var version = config.subjectAuthorizationVersions[subject] || '';
  return crypto.createHash('sha256').update(JSON.stringify([enabled, roles, customerId, version])).digest('base64url');
}

function createMemorySessionStateStore() {
  var entries = new Map();
  return {
    async register(sessionId, state) {
      entries.set(sessionId, Object.assign({}, state, { revoked: false, lastActivityAt: state.issuedAt }));
    },
    async checkAndTouch(sessionId, expected, current, idleTimeoutMs) {
      var entry = entries.get(sessionId);
      if (!entry || entry.revoked || entry.subject !== expected.subject || entry.authorizationVersion !== expected.authorizationVersion ||
          entry.authzEpoch !== expected.authzEpoch || current - entry.lastActivityAt >= idleTimeoutMs || current >= entry.absoluteExpiresAt) return false;
      entry.lastActivityAt = current;
      return true;
    },
    async revoke(sessionId, ttlMs) {
      var entry = entries.get(sessionId);
      if (entry) entry.revoked = true;
      else entries.set(sessionId, { revoked: true, absoluteExpiresAt: Date.now() + ttlMs });
      setTimeout(function () { entries.delete(sessionId); }, Math.max(1, ttlMs)).unref();
    }
  };
}

function createRedisSessionStateStore(client, prefix) {
  prefix = prefix || 'shopledger:auth-state:';
  var registerScript = "redis.call('SET', KEYS[1], cjson.encode({subject=ARGV[1], authorizationVersion=ARGV[2], authzEpoch=ARGV[3], issuedAt=tonumber(ARGV[4]), lastActivityAt=tonumber(ARGV[4]), absoluteExpiresAt=tonumber(ARGV[5]), revoked=false}), 'PX', ARGV[6]); return 1";
  var checkScript = "local raw=redis.call('GET', KEYS[1]); if not raw then return 0 end; local s=cjson.decode(raw); if s.revoked or s.subject ~= ARGV[1] or s.authorizationVersion ~= ARGV[2] or s.authzEpoch ~= ARGV[3] or tonumber(ARGV[4]) - tonumber(s.lastActivityAt) >= tonumber(ARGV[5]) or tonumber(ARGV[4]) >= tonumber(s.absoluteExpiresAt) then return 0 end; s.lastActivityAt=tonumber(ARGV[4]); redis.call('SET', KEYS[1], cjson.encode(s), 'PX', ARGV[6]); return 1";
  var revokeScript = "local raw=redis.call('GET', KEYS[1]); local ttl=tonumber(ARGV[1]); if raw then local s=cjson.decode(raw); s.revoked=true; redis.call('SET', KEYS[1], cjson.encode(s), 'PX', ttl) else redis.call('SET', KEYS[1], cjson.encode({revoked=true}), 'PX', ttl) end; return 1";
  function key(sessionId) { return prefix + sessionId; }
  return {
    async register(sessionId, state) {
      var ttl = Math.max(1, state.absoluteExpiresAt - state.issuedAt);
      await client.eval(registerScript, { keys: [key(sessionId)], arguments: [state.subject, state.authorizationVersion, state.authzEpoch, String(state.issuedAt), String(state.absoluteExpiresAt), String(ttl)] });
    },
    async checkAndTouch(sessionId, expected, current, idleTimeoutMs) {
      var remaining = Math.max(1, expected.absoluteExpiresAt - current);
      var result = await client.eval(checkScript, { keys: [key(sessionId)], arguments: [expected.subject, expected.authorizationVersion, expected.authzEpoch, String(current), String(idleTimeoutMs), String(remaining)] });
      return Number(result) === 1;
    },
    async revoke(sessionId, ttlMs) {
      await client.eval(revokeScript, { keys: [key(sessionId)], arguments: [String(Math.max(1, ttlMs))] });
    }
  };
}

exports.subjectAuthorizationVersion = subjectAuthorizationVersion;
exports.createMemorySessionStateStore = createMemorySessionStateStore;
exports.createRedisSessionStateStore = createRedisSessionStateStore;
