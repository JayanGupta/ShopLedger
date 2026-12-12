var crypto = require('crypto');
var fs = require('fs');
var path = require('path');

var credentialsFile = path.join(__dirname, '..', 'data', '.shopledger-auth.json');

function digest(value) {
  return crypto.createHash('sha256').update(value).digest();
}

exports.createMiddleware = function () {
  var credentials;
  try {
    credentials = JSON.parse(fs.readFileSync(credentialsFile, 'utf8'));
  } catch (error) {
    throw new Error('Cannot read ShopLedger accounts. Run npm run setup-auth or check data/.shopledger-auth.json.');
  }

  var roles = ['admin', 'operator'];
  var passwords = roles.map(function (role) { return credentials && credentials[role]; });
  if (passwords.some(function (password) { return typeof password !== 'string' || password.length < 24; }) ||
      passwords[0] === passwords[1]) {
    throw new Error('ShopLedger requires distinct admin and operator passwords of at least 24 characters.');
  }
  var hashes = roles.map(function (role, index) { return digest(role + ':' + passwords[index]); });

  return function (req, res, next) {
    res.set('Cache-Control', 'no-store');
    if (req.hostname !== 'localhost' && req.hostname !== '127.0.0.1') return res.sendStatus(403);

    var authorization = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(req.get('Authorization') || '');
    if (authorization) {
      var supplied = digest(Buffer.from(authorization[1], 'base64'));
      for (var i = 0; i < hashes.length; i++) {
        if (crypto.timingSafeEqual(hashes[i], supplied)) req.shopLedgerRole = roles[i];
      }
    }
    if (!req.shopLedgerRole) {
      res.set('WWW-Authenticate', 'Basic realm="ShopLedger", charset="UTF-8"');
      return res.sendStatus(401);
    }
    if (req.method === 'POST' && !req.is('application/json')) return res.sendStatus(415);
    next();
  };
};

if (require.main === module) {
  var accounts = {
    admin: crypto.randomBytes(24).toString('base64url'),
    operator: crypto.randomBytes(24).toString('base64url')
  };
  try {
    fs.writeFileSync(credentialsFile, JSON.stringify(accounts, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Created ShopLedger accounts in data/.shopledger-auth.json');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('ShopLedger accounts already exist in data/.shopledger-auth.json');
  }
}
