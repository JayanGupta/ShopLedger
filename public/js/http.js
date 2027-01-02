let sessionToken = '';
let operatorName = '';

function sessionExpired(x) {
  if (!x.getResponseHeader || x.getResponseHeader('X-ShopLedger-Auth') !== 'oidc') return false;
  if (x.status !== 401 && x.getResponseHeader('X-ShopLedger-Revoked') !== '1') return false;
  if (x.getResponseHeader('X-ShopLedger-Revoked') === '1') clearRetries();
  else generation++; // Keep opaque keys through ordinary expiry for same-tab recovery.
  window.location.replace('/auth/signed-out');
  return true;
}

export function get(url, cb, receiptToken) {
  let x = new XMLHttpRequest();
  x.open('GET', url);
  if (receiptToken) x.setRequestHeader('Idempotency-Key',receiptToken);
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

let generation = 0;
const checking = new Set();
let notifyRecovery = () => {};
async function digest(value) {
  const bytes = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2,'0')).join('');
}

async function retryKey(url) {
  return 'sl-retry:' + await digest(JSON.stringify([operatorName,url]));
}

export function clearRetries() {
  generation++;
  checking.clear();
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key.startsWith('sl-retry:') || key.startsWith('retry:')) sessionStorage.removeItem(key);
    }
  } catch { /* A blocked storage API must never prevent sign-out. */ }
}
const unknown = 'Save outcome unknown. Check saved records before retrying unchanged.';

export async function abandonRetry(url) {
  try {
    const key = await retryKey(url);
    if (checking.has(key) || JSON.parse(sessionStorage.getItem(key) || 'null')?.saved) return false;
    if (sessionStorage.getItem(key)) {
      if (!window.confirm('A previous save is unconfirmed. Have you checked saved records and want to start a new operation?')) return false;
      sessionStorage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}

export async function post(url, data, cb) {
  let x = new XMLHttpRequest();
  x.open('POST', url);
  x.setRequestHeader('Content-Type', 'application/json');
  if (sessionToken) x.setRequestHeader('X-CSRF-Token', sessionToken);
  let key = null;
  const body = JSON.stringify(data);
  const command = url !== '/auth/logout' && url !== '/api/pricing/preview';
  if (command) {
    const started = generation;
    try {
      const [scope, fingerprint] = await Promise.all([retryKey(url), digest(body)]);
      if (started !== generation) return cb(0,{error:unknown});
      key = scope;
      if (checking.has(key)) return cb(0,{error:'Verify your previous receipt before submitting again.'});
      const original = sessionStorage.getItem(key);
      const previous = JSON.parse(original || 'null');
      if (previous && !previous.owner) {
        // The scope already matches this operator and URL. Verify before any replay.
        await recoverReceipts(notifyRecovery,[url],true);
        return cb(0,{error:'Checking an earlier transaction. Verify its receipt before retrying.'});
      }
      if (previous?.saved)
        return cb(0,{error:'Acknowledge the saved receipt before starting another transaction.'});
      if (previous && previous.fingerprint !== fingerprint &&
          !window.confirm('A previous save is unconfirmed. Have you checked saved records and want to start a new operation?'))
        return cb(0,{error:unknown});
      const token = previous?.fingerprint === fingerprint ? previous.token : window.crypto.randomUUID();
      const owner = await digest(JSON.stringify([operatorName,token]));
      if (started !== generation) return cb(0,{error:unknown});
      if (sessionStorage.getItem(key) !== original)
        return cb(0,{error:unknown});
      sessionStorage.setItem(key, JSON.stringify({fingerprint,token,owner}));
      x.setRequestHeader('Idempotency-Key', token);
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
        : x.status === (/\/(cancel|complete)$/.test(url) ? 200 : 201) && parsed?.id;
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

// Resolve only keys tagged for this operator. Never store a customer, route or request body.
export async function recoverReceipts(show,urls=['/api/orders'],legacyOnly=false) {
  const started = generation;
  if (!legacyOnly) notifyRecovery = show;
  let scopes;
  try {
    for (let i=0;i<sessionStorage.length;i++) {
      const key = sessionStorage.key(i);
      if (!key.startsWith('sl-retry:')) continue;
      let raw = sessionStorage.getItem(key);
      const entry = JSON.parse(raw);
      if (!entry?.token || !entry.fingerprint || (legacyOnly && entry.owner)) continue;
      const {token,fingerprint} = entry;
      const owner = await digest(JSON.stringify([operatorName,token]));
      if (!entry.owner) {
        // Older fingerprints already include the operator and route in the storage key.
        scopes ??= new Set(await Promise.all(urls.map(retryKey)));
        if (!scopes.has(key) || started !== generation || sessionStorage.getItem(key) !== raw) continue;
        raw = JSON.stringify({...entry,owner});
        sessionStorage.setItem(key,raw);
      } else if (entry.owner !== owner) continue;
      if (started !== generation || checking.has(key)) continue;
      checking.add(key);
      let pending = false;
      function verify() {
        if (pending || started !== generation || sessionStorage.getItem(key) !== raw) return false;
        pending = true;
        get('/api/operation-receipt', result,token);
        return true;
      }
      function result(data) {
        if (started !== generation) return;
        pending = false;
        const unavailable = () => show(entry.saved
          ? 'Previously saved receipt. Verify again to acknowledge it.'
          : 'Receipt lookup failed. Verify before submitting again.',undefined,verify);
        try {
          if (sessionStorage.getItem(key) !== raw) return checking.delete(key);
          if (data?.saved === false && !entry.saved) {
            checking.delete(key);
            return show('Unconfirmed save. Check records before retrying unchanged.');
          }
          if (data?.saved !== true || !(data.orderId || data.settlementId)) return unavailable();
          const saved = JSON.stringify({fingerprint,token,owner,saved:true});
          sessionStorage.setItem(key,saved);
          checking.delete(key);
          const record = data.settlementId ? 'Settlement #'+data.settlementId : 'Order #'+data.orderId;
          const action = ['created','completed','cancelled'].includes(data.operation) ? data.operation : 'saved';
          const destination = data.settlementId ? 'Khata' : 'the register';
          show(record+' was '+action+'. Check '+destination+' before starting a new transaction.',()=>{
            if (started !== generation || sessionStorage.getItem(key) !== saved) return false;
            sessionStorage.removeItem(key);
            return true;
          });
        } catch { unavailable(); }
      }
      verify();
    }
  } catch { show('Check saved records before retrying. Recovery unavailable.'); }
}

export function recoverPayments(customers) {
  return recoverReceipts(notifyRecovery,customers.map(c=>'/api/customers/'+c.id+'/settle'),true);
}

export async function setOperator(user) {
  generation++;
  checking.clear();
  sessionToken = user.csrfToken || '';
  operatorName = user.name;
  // Upgrade pending requests from older tabs without retaining their raw payload.
  const prefix = 'retry:' + (sessionToken ? operatorName + ':' : '');
  try {
    const legacy = [];
    for (let i=0; i<sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key.startsWith('retry:')) legacy.push(key);
    }
    for (const key of legacy) {
      try {
        if (!key.startsWith(prefix + '/api/')) continue;
        const {body,token} = JSON.parse(sessionStorage.getItem(key));
        const scope = await retryKey(key.slice(prefix.length));
        const fingerprint = await digest(body);
        const owner = await digest(JSON.stringify([operatorName,token]));
        if (!sessionStorage.getItem(scope)) sessionStorage.setItem(scope, JSON.stringify({fingerprint,token,owner}));
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      } finally { sessionStorage.removeItem(key); }
    }
  } catch { /* Keep other pending operations intact if storage is unavailable. */ }
}
