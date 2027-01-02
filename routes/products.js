'use strict';
const router = require('express').Router();
const catalog = require('../services/catalog');

router.get('/products', (req, res) => {
  const {category, search} = req.query;
  if ([category, search].some(v => v != null && typeof v !== 'string'))
    return res.status(400).json({error:'Invalid product filters'});
  res.json(catalog.listProducts({category, search}));
});
router.get('/coupons', (req, res) => res.json(catalog.listCoupons()));

module.exports = router;
