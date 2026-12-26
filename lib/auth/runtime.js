'use strict';

var session = require('express-session');
var sessionState = require('./sessionState');

async function createRedisResources(config, dependencies) {
  dependencies = dependencies || {};
  var redis = dependencies.redis || require('redis');
  var logger = dependencies.logger || console;
  var client = redis.createClient({ url: config.redisUrl });
  client.on('error', function () {
    logger.error(JSON.stringify({ event: 'auth_redis_client_error', severity: 'error' }));
  });
  try {
    await client.connect();
  } catch (_) {
    logger.error(JSON.stringify({ event: 'auth_redis_startup_error', severity: 'error' }));
    throw new Error('Authentication storage unavailable');
  }

  var connectRedisModule = dependencies.connectRedisModule || await import('connect-redis');
  var RedisStore = connectRedisModule.RedisStore;
  var sessionStore = new RedisStore({
    client: client,
    prefix: 'shopledger:sess:',
    ttl: Math.ceil(config.absoluteTimeoutMs / 1000)
  });
  var rateLimitRedis = require('rate-limit-redis');
  var rateLimitStore = new rateLimitRedis.RedisStore({
    prefix: 'shopledger:login-limit:',
    sendCommand: function () {
      return client.sendCommand(Array.from(arguments));
    }
  });

  return {
    sessionStore: sessionStore,
    rateLimitStore: rateLimitStore,
    sessionStateStore: sessionState.createRedisSessionStateStore(client),
    client: client,
    close: function () { return client.quit(); }
  };
}

async function createRuntimeResources(config, dependencies) {
  if (config.sessionDriver === 'redis') return createRedisResources(config, dependencies);
  return {
    sessionStore: new session.MemoryStore(),
    rateLimitStore: undefined,
    sessionStateStore: createMemoryStateStore(),
    close: async function () {}
  };
}

function createMemoryStateStore() {
  return sessionState.createMemorySessionStateStore();
}

exports.createRuntimeResources = createRuntimeResources;
exports.createRedisResources = createRedisResources;
