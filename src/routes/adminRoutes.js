const express = require('express');
const router = express.Router();
const { isLoggedIn, isAdmin } = require('../middleware/auth');

// Admin dashboard (placeholder)
router.get('/admin/dashboard', isLoggedIn, isAdmin, (req, res) => {
  res.render('admin/dashboard', { title: 'لوحة التحكم' });
});

module.exports = router;
