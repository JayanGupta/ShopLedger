var express = require('express');
var bodyParser = require('body-parser');
var path = require('path');

var config = require('./config');
const orderService = require('./services/orders');

var productRoutes = require('./routes/products');
var orderRoutes = require('./routes/orders');
var customerRoutes = require('./routes/customers');
var reportRoutes = require('./routes/reports');

var app = express();
const access = require('./lib/access');
const settings = require('./services/oidc').settings();
app.disable('x-powered-by');
app.use(require('./lib/telemetry').middleware);
app.use((req,res,next) => {
  res.set({
    'Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
  });
  next();
});
if (settings) {
  app.use(require('./routes/auth').router(settings));
} else {
  app.use((req,res,next) => {
    if (!['127.0.0.1','localhost'].includes(req.hostname) || req.get('X-Forwarded-Host') || req.get('X-Forwarded-Proto'))
      return res.status(403).send('Local development only');
    next();
  });
  app.use(access.middleware(undefined, require('./services/access').enabled));
}
app.get('/api/me', (req,res) => res.json({ ...access.current(), csrfToken:res.locals.csrfToken }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', customerRoutes);
app.use('/api', reportRoutes);

// Added Nov 2021 (Neha): Printable HTML invoice view for the accountant
app.param('id', require('./routes/http').checkId);
app.get('/orders/:id/invoice', function (req, res) {
  const html = orderService.printInvoice(req.params.id);
  if (!html) return res.status(404).send('Order not found');
  res.send(html);
});

app.use(function (err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.code === 'REPORT_BUSY') return res.status(503).json({error:'Reports busy. Retry shortly.'});
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (err.code === 'ERR_SQLITE_ERROR' && [5,6].includes(err.errcode)) {
    res.locals.outcome = 'database_busy';
    return res.status(503).json({error:'Database busy. Retry with the same operation key.'});
  }
  if (status === 500) console.error('ShopLedger request failed', res.locals.requestId);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request body' });
});

if (require.main === module) {
  require('./repositories/connection').open();
  const listener = app.listen(config.port, '127.0.0.1', function () {
    console.log('ShopLedger listening on http://127.0.0.1:' + config.port);
  });
  function shutdown() {
    listener.close(() => require('./repositories/connection').close());
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

module.exports = app;
