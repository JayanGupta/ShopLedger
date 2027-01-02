'use strict';
const records = require('./records');

exports.ensureActive = function (db, actor) {
  const user = db.prepare('SELECT active,role FROM users WHERE subject=?').get(actor.name);
  if (user && !user.active) return false;
  if (user?.role !== actor.role) records.user(db,actor.name,actor.role);
  return true;
};
