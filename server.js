var express = require('express');
var bodyParser = require('body-parser');
var cookieParser = require('cookie-parser');
var path = require('path');
var helmet = require('helmet');
var session = require('express-session');

var config = require('./config');
var lazyStore = require('./lib/lazyStore');
var orders = require('./lib/orders');
var invoice = require('./lib/invoice');
var authConfigModule = require('./lib/auth/config');
var googleOidc = require('./lib/auth/googleOidc');
var authRouterModule = require('./lib/auth/router');
var authRuntime = require('./lib/auth/runtime');
var authorization = require('./lib/auth/authorization');

var productRoutes = require('./routes/products');
var orderRoutes = require('./routes/orders');
var customerRoutes = require('./routes/customers');
var reportRoutes = require('./routes/reports');

async function createApp(options) {
  options = options || {};
  var env = options.env || process.env;
  var authConfig = authConfigModule.loadAuthConfig(env);
  if (authConfig.nodeEnv !== 'test' && (options.oidcProvider || options.sessionStore || options.rateLimitStore || options.sessionStateStore || options.businessStore || options.clock || options.runtimeDependencies)) {
    throw new Error('Injected authentication adapters are restricted to test mode');
  }
  var provider = options.oidcProvider || await googleOidc.createGoogleOidcProvider(authConfig);
  var resources;
  if (options.sessionStore) {
    resources = {
      sessionStore: options.sessionStore,
      rateLimitStore: options.rateLimitStore,
      sessionStateStore: options.sessionStateStore || require('./lib/auth/sessionState').createMemorySessionStateStore(),
      close: async function () {}
    };
  } else {
    resources = await authRuntime.createRuntimeResources(authConfig);
  }
  var app = express();
  var businessStore = options.businessStore || lazyStore;
  var clock = options.clock || Date.now;

  app.disable('x-powered-by');
  if (authConfig.trustProxyHops > 0) app.set('trust proxy', authConfig.trustProxyHops);
  // Existing markup uses inline event handlers; enable a tailored CSP after the frontend cleanup.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(bodyParser.json());
  app.use(session({
    name: authConfig.sessionCookieName,
    secret: authConfig.sessionSecret,
    store: resources.sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: authConfig.idleTimeoutMs
    }
  }));
  app.use(cookieParser());
  app.use(authRouterModule.sessionIdentity(authConfig, clock, resources.sessionStateStore));
  var authRoutes = authRouterModule.createAuthRouter({
    config: authConfig,
    oidcProvider: provider,
    rateLimitStore: resources.rateLimitStore,
    sessionStateStore: resources.sessionStateStore,
    now: clock
  });
  app.use('/auth', authRoutes.router);
  app.use(express.static(path.join(__dirname, 'public')));

  var businessRouteOptions = { store: businessStore, csrfProtection: authRoutes.csrf.doubleCsrfProtection };
  app.use('/api', productRoutes.createRouter(businessRouteOptions));
  app.use('/api', orderRoutes.createRouter(businessRouteOptions));
  app.use('/api', customerRoutes.createRouter(businessRouteOptions));
  app.use('/api', reportRoutes.createRouter(businessRouteOptions));

  // Added Nov 2021 (Neha): Printable HTML invoice view for the accountant
  app.get('/orders/:id/invoice', authorization.requireAuthenticated, function (req, res) {
    var staff = authorization.hasAnyRole(req, ['Cashier', 'Finance', 'Manager', 'Administrator']);
    var customer = req.auth.roles.indexOf('Customer') !== -1;
    if (!staff && !customer) return res.status(403).json({ error: 'Insufficient permissions' });
    var db = businessStore.read();
    var o = orders.get(db, req.params.id);
    if (!o) return res.status(404).send('Order not found');
    if (!staff && !authorization.isCustomerOwner(req, o.customerId)) {
      return res.status(404).send('Invoice not found');
    }
    res.send(invoice.render(o));
  });

  // app.get('/api/orders/:id/pdf', function (req, res) { ... });  // never finished
  app.use(function (error, req, res, next) {
    if (res.headersSent) return next(error);
    if (error && error.status === 403) return res.status(403).json({ error: 'Invalid CSRF token' });
    return res.status(500).json({ error: 'Request failed' });
  });
  app.locals.closeAuthResources = resources.close;
  return app;
}

async function start() {
  var app = await createApp();
  var port = Number(process.env.PORT || config.port);
  var server = app.listen(port, function () {
    console.log('ShopLedger listening on port ' + port);
  });
  server.on('close', function () {
    if (app.locals.closeAuthResources) app.locals.closeAuthResources().catch(function () {});
  });
  return server;
}

if (require.main === module) {
  start().catch(function () {
    console.error('ShopLedger startup failed: authentication configuration or services unavailable');
    process.exitCode = 1;
  });
}

module.exports = createApp;
module.exports.createApp = createApp;
