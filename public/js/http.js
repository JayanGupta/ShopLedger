let sessionToken = '';
let operatorName = '';

function sessionExpired(x) {
  if (!x.getResponseHeader || x.getResponseHeader('X-ShopLedger-Auth') !== 'oidc') return false;
  if (x.status !== 401 && x.getResponseHeader('X-ShopLedger-Revoked') !== '1') return false;
  window.location.replace('/auth/signed-out');
  return true;
}

export function get(url, cb) {
  let x = new XMLHttpRequest();
  x.open('GET', url);
  x.onload = function () {
    if (sessionExpired(x)) return;
    let data = null;
    try {
      if (x.status === 200) data = JSON.parse(x.responseText);
    } catch (e) {
      data = null;
    }
    cb(data, x.status);
  };
  x.timeout = 30000;
  x.onerror = x.ontimeout = () => cb(null, 0);
  x.send();
}

const retryKey = url => 'retry:' + (sessionToken ? operatorName + ':' : '') + url;
const unknown = 'Save outcome unknown. Check saved records before retrying unchanged.';

export function abandonRetry(url) {
  try {
    const key = retryKey(url);
    if (sessionStorage.getItem(key)) {
      if (!window.confirm('A previous save is unconfirmed. Have you checked saved records and want to start a new operation?')) return false;
      sessionStorage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}

export function post(url, data, cb) {
  let x = new XMLHttpRequest();
  x.open('POST', url);
  x.setRequestHeader('Content-Type', 'application/json');
  if (sessionToken) x.setRequestHeader('X-CSRF-Token', sessionToken);
  let key = null;
  const body = JSON.stringify(data);
  const command = url !== '/auth/logout' && url !== '/api/pricing/preview';
  if (command) {
    key = retryKey(url);
    try {
      const previous = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (previous && previous.body !== body && !abandonRetry(url)) return cb(0,{error:unknown});
      const operation = previous?.body === body ? previous : {body, token:window.crypto.randomUUID()};
      sessionStorage.setItem(key, JSON.stringify(operation));
      x.setRequestHeader('Idempotency-Key', operation.token);
    } catch {
      return cb(0, {error:'Cannot store retry information. Check browser storage before saving.'});
    }
  }
  x.onload = function () {
    if (sessionExpired(x)) return;
    let parsed;
    try { parsed = JSON.parse(x.responseText); } catch { parsed = null; }
    if (command) {
      const confirmed = url.endsWith('/settle') ? x.status === 201 && parsed?.settlement?.id
        : x.status === (url.endsWith('/cancel') ? 200 : 201) && parsed?.id;
      const rejected = [400,409,413,415].includes(x.status) && parsed?.error;
      if (!confirmed && !rejected) return cb(0,{error:unknown});
      try { sessionStorage.removeItem(key); } catch { /* Saved result remains replayable. */ }
    }
    cb(x.status, parsed || {error:'Request failed'});
  };
  x.timeout = 30000;
  x.onerror = x.ontimeout = () => cb(0, {error:command ? unknown : 'Connection lost. Retry.'});
  x.send(body);
}

export function setOperator(user) {
  sessionToken = user.csrfToken || '';
  operatorName = user.name;
}
