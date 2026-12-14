const express = require('express');
const router = express.Router();
const Category = require('../models/Category');

// Home page — load categories from database
router.get('/', async (req, res) => {
  try {
    const categories = await Category.getAll();
    res.render('index', { title: 'Pet Marketplace', categories });
  } catch (err) {
    console.error('Home page error:', err);
    res.render('index', { title: 'Pet Marketplace', categories: [] });
  }
});

module.exports = router;
