
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/authMiddleware');

// VIEW ALL CUSTOMERS - ADMIN ONLY
router.get('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const [customers] = await db.query(`
      SELECT id, full_name, email, phone, role,
             customer_type, wholesale_approved, created_at
      FROM users
      WHERE role = 'customer'
      ORDER BY created_at DESC
    `);

    res.json({ success: true, customers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
