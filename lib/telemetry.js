'use strict';
const { AsyncLocalStorage } = require('node:async_hooks');
const { randomUUID } = require('node:crypto');
const requests = new AsyncLocalStorage();

exports.acquireWriter = db => {
  const start = performance.now();
  try {
    db.exec('BEGIN IMMEDIATE');
  } finally {
    const context = requests.getStore();
    if (context) context.lockMs = +(performance.now() - start).toFixed(2);
  }
};

exports.middleware = (req,res,next) => {
  const start = performance.now();
  const requestId = randomUUID();
  res.set('X-Request-Id', requestId);
  res.locals.requestId = requestId;
  if (process.env.NODE_ENV !== 'production' && process.env.SHOPLEDGER_LOG !== '1') return next();
  const event = {event:'request', requestId, method:req.method};
  res.once('close', () => {
    // Only route templates and fixed outcome codes. Never emit the URL, body or headers.
    const status = res.writableFinished ? res.statusCode : 499;
    console.log(JSON.stringify({
      ...event, timestamp:new Date().toISOString(), route:req.route?.path || 'middleware',
      actor:res.locals.actor || null, status,
      outcome:res.locals.outcome || (status >= 400 ? 'failed' : 'ok'),
      durationMs:+(performance.now()-start).toFixed(2)
    }));
  });
  requests.run(event, next);
};
