const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET ALL CATEGORIES
router.get('/', async (req, res) => {
  try {
    const [categories] = await db.query(
      'SELECT id, name, description FROM categories ORDER BY id ASC'
    );

    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
