'use strict';
const { randomBytes, createHash } = require('node:crypto');
const random = () => randomBytes(32).toString('base64url');
const digest = token => createHash('sha256').update(token).digest('hex');
const minute = 60000;
const idle = 30 * minute;
const maximum = 8 * 60 * minute;
const lifetime = 5 * minute;

// Single-process deployment. Raw session IDs stay in cookies. Restarts revoke every session.
exports.create = function (clock = Date.now) {
  const flows = new Map(), sessions = new Map();
  function prune(map) {
    const now = clock();
    for (const [key, record] of map) {
      if (record.expires <= now || record.idleUntil <= now) map.delete(key);
    }
  }
  return {
    begin(flow, destination) {
      prune(flows);
      if (flows.size >= 1024) throw Error('Too many pending sign-ins');
      const token = random();
      flows.set(digest(token), { flow, destination, expires:clock()+lifetime });
      return token;
    },
    consume(token) {
      if (!token) return;
      const key = digest(token);
      const record = flows.get(key);
      flows.delete(key);
      if (record && record.expires > clock()) return record;
    },
    issue({actor,expires}, old) {
      prune(sessions);
      if (old) sessions.delete(digest(old));
      if (sessions.size >= 4096) throw Error('Session capacity reached');
      const now = clock(), token = random();
      const expiry = Math.min(expires,now+maximum);
      sessions.set(digest(token), {actor, csrf:random(), expires:expiry, idleUntil:now+idle});
      return {token, seconds:Math.floor((expiry-now)/1000)};
    },
    get(token) {
      if (!token) return;
      const key = digest(token);
      const session = sessions.get(key);
      if (!session) return;
      const now = clock();
      if (session.expires <= now || session.idleUntil <= now) {
        sessions.delete(key);
        return;
      }
      return session;
    },
    touch(session) { session.idleUntil = clock()+idle; },
    revokeActor(name) {
      for (const [key,session] of sessions) {
        if (session.actor.name === name) sessions.delete(key);
      }
    },
    revoke(token) { if (token) sessions.delete(digest(token)); }
  };
};
