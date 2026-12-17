const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/authMiddleware');

// VIEW ALL CUSTOMERS - ADMIN ONLY
router.get('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const [customers] = await db.query(`
      SELECT u.id, u.full_name, u.email, u.phone, u.role,
             u.customer_type, u.wholesale_approved,
             u.default_delivery_address, u.preferred_payment_method,
             u.created_at,
             COUNT(o.id) AS order_count,
             COALESCE(SUM(CASE WHEN o.order_status != 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS total_spent
      FROM users u
      LEFT JOIN orders o ON o.user_id = u.id
      WHERE u.role = 'customer'
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);

    res.json({ success: true, customers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE CUSTOMER TYPE / WHOLESALE APPROVAL - ADMIN ONLY
router.put('/:id/wholesale', verifyToken, adminOnly, async (req, res) => {
  try {
    const { customer_type, wholesale_approved } = req.body;

    if (
      customer_type !== undefined &&
      customer_type !== 'retail' &&
      customer_type !== 'wholesale'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Customer type must be retail or wholesale.'
      });
    }

    const [existing] = await db.query(
      "SELECT id, customer_type, wholesale_approved FROM users WHERE id = ? AND role = 'customer'",
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.'
      });
    }

    const nextType = customer_type ?? existing[0].customer_type;
    const nextApproved =
      nextType === 'retail'
        ? false
        : wholesale_approved !== undefined
          ? Boolean(wholesale_approved)
          : Boolean(existing[0].wholesale_approved);

    await db.query(
      `UPDATE users
       SET customer_type = ?, wholesale_approved = ?
       WHERE id = ? AND role = 'customer'`,
      [nextType, nextApproved, req.params.id]
    );

    res.json({
      success: true,
      message: 'Customer account permissions updated.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
