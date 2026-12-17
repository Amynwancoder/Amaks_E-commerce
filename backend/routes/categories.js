const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/authMiddleware');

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

// CREATE CATEGORY - ADMIN ONLY
router.post('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const { name, description } = req.body;
    const cleanName = name ? String(name).trim() : '';

    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required.'
      });
    }

    const [result] = await db.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [cleanName, description ? String(description).trim() : null]
    );

    res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      categoryId: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Category already exists.'
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
