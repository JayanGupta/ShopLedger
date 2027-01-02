'use strict';
const router = require('express').Router();
router.param('id', require('./http').checkId);
const { command } = require('./http');
const service = require('../services/customers');

router.get('/customers', (req, res) => res.json(service.list()));
router.post('/customers/:id/settle', command(201, (context, params) => service.recordSettlement(params.id, context)));

module.exports = router;
