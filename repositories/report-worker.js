'use strict';
// Independent read snapshot. Never run schema upgrades or acquire the POS writer.
const {parentPort,workerData} = require('node:worker_threads');
const {DatabaseSync} = require('node:sqlite');
const reports = require('./reports');
const {file,filters} = workerData;
const db = new DatabaseSync(file,{readOnly:true});
let result;
try {
  db.exec('PRAGMA busy_timeout=5000; BEGIN');
  result = filters ? reports.page(filters,db) : reports.dashboard(db);
} finally {
  db.close();
}
parentPort.postMessage(result);
