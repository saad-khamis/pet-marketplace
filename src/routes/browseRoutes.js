const express = require('express');
const router = express.Router();

// Browse listings page (placeholder)
router.get('/browse', (req, res) => {
  res.render('browse/index', { title: 'تصفح الحيوانات' });
});

module.exports = router;
