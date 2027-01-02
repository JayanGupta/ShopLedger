'use strict';
if (process.env.NODE_ENV && process.env.NODE_ENV !== 'development') throw Error('Development mode only');
process.env.NODE_ENV = 'development';
if (process.argv.includes('--demo')) {
  const path = require('node:path');
  const dir = path.join(__dirname,'../runtime/demo');
  process.env.SHOPLEDGER_DIR = dir;
  if (!require('node:fs').existsSync(path.join(dir,'shop.sqlite')))
    require('./import-json').importJson(path.join(__dirname,'../data/demo.json'),dir);
}
const app = require('../server');
require('../repositories/connection').open();
const port = require('../config').port;
app.listen(port,'127.0.0.1',() => console.log('Local development at http://127.0.0.1:' + port));
