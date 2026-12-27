'use strict';
if (process.env.NODE_ENV && process.env.NODE_ENV !== 'development') throw Error('Development mode only');
process.env.NODE_ENV = 'development';
const app = require('../server');
const port = require('../config').port;
app.listen(port,'127.0.0.1',() => console.log('Local development at http://127.0.0.1:' + port));
