// Starts the app from a temporary copy, so tests never touch data/db.json
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

exports.startApp = async function (t, changeDb) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-test-'));
  for (const name of ['server.js', 'config.js', 'lib', 'routes', 'public']) {
    fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
  }
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');

  const db = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'db.json'), 'utf8'));
  if (changeDb) changeDb(db);
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'db.json'), JSON.stringify(db));

  const server = require(path.join(dir, 'server.js')).listen(0);
  await new Promise(function (resolve) { server.once('listening', resolve); });
  t.after(function () {
    server.closeAllConnections();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const url = 'http://localhost:' + server.address().port;
  return {
    get: async function (p) { return (await fetch(url + p)).json(); },
    text: async function (p) { return (await fetch(url + p)).text(); },
    post: async function (p, body) {
      const res = await fetch(url + p, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {})
      });
      return { status: res.status, body: await res.json() };
    }
  };
};
