const key = 'shopledger-demo-v1';
const handlers = new Map();
const router = {};
for (const method of ['get', 'post']) {
  router[method] = (path, fn) => handlers.set(method.toUpperCase() + ' /api' + path, fn);
}
const store = {
  read: () => JSON.parse(localStorage.getItem(key) || 'null') || structuredClone(seed),
  write: db => localStorage.setItem(key, JSON.stringify(db)),
  appendAudit(db, action, details) {
    db.auditLog.unshift({ ts: new Date().toISOString(), action, details });
    db.auditLog = db.auditLog.slice(0, 100);
  }
};
const modules = { config, 'lib/store': store, express: { Router: () => router } };
function register(name, fn) {
  const mod = { exports: {} };
  const resolve = id => modules[id.replace(/^\.\.\//, '').replace(/^\.\//, 'lib/')];
  fn(resolve, mod, mod.exports);
  modules[name] = mod.exports;
}
window.demoRequest = async (url, options) => {
  const parsed = new URL(url, location.href);
  const id = parsed.pathname.match(/\/(\d+)(?:\/|$)/)?.[1];
  const route = parsed.pathname.replace(/\/\d+(?=\/|$)/, '/:id');
  const fn = handlers.get((options.method || 'GET') + ' ' + route);
  let status = 200;
  let result;
  const res = {
    status(code) { status = code; return this; },
    json(value) { result = value; }
  };
  fn({ query: Object.fromEntries(parsed.searchParams), params: { id },
    body: JSON.parse(options.body || '{}') }, res);
  return { status, json: async () => result };
};
document.getElementById('reset-demo').onclick = () => {
  if (confirm('Reset this browser to an empty practice ledger?')) {
    localStorage.removeItem(key);
    location.reload();
  }
};
const invoiceId = new URLSearchParams(location.search).get('invoice');
if (invoiceId) {
  window.invoiceView = true;
  queueMicrotask(() => {
    const order = modules['lib/orders'].get(store.read(), invoiceId);
    if (!order) {
      document.body.textContent = 'Order unavailable in this browser.';
      return;
    }
    document.open();
    document.write(modules['lib/invoice'].render(order));
    document.close();
  });
}
