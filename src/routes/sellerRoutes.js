const express = require('express');
const router = express.Router();
const { isLoggedIn, isSeller } = require('../middleware/auth');

// Seller verification page (placeholder)
router.get('/seller/verify', isLoggedIn, isSeller, (req, res) => {
  res.render('seller/verify', { title: 'توثيق حساب البائع' });
});

module.exports = router;
