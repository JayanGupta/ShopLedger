'use strict';
const access = require('../lib/access');
const { ServiceError } = require('../services/errors');
const statuses = { invalid: 400, conflict: 409 };

exports.checkId = (req, res, next, id) => {
  if (!/^[0-9]+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1)
    return res.status(400).json({error:'Invalid record ID'});
  next();
};

function respond(res, work) {
  try {
    const { status, value } = work();
    return res.status(status).json(value);
  } catch (err) {
    if (!(err instanceof ServiceError) || !statuses[err.kind]) throw err;
    if (res.locals) res.locals.outcome = err.outcome || err.kind;
    return res.status(statuses[err.kind]).json({ error: err.message });
  }
}

exports.json = (res, work) => respond(res, () => ({status: 200, value: work()}));

exports.command = (success, run) => (req, res) => respond(res, () => run({
  identity: access.current(), requestId: res.locals?.requestId,
  token: req.get('Idempotency-Key'),
  path: req.originalUrl,
  body: req.body,
  success
}, req.params));
