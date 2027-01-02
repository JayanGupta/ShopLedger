'use strict';
const connection = require('../repositories/connection');
const users = require('../repositories/users');

exports.enabled = actor => users.ensureActive(connection.open(), actor);
