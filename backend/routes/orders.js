
const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, adminOnly } = require('../middleware/authMiddleware');

// ALLOWED ORDER STATUSES
const allowedStatuses = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled'
];

// GET ALL ORDERS - ADMIN ONLY
router.get('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT orders.*, users.full_name, users.email, users.phone
      FROM orders
      JOIN users ON orders.user_id = users.id
      ORDER BY orders.created_at DESC
    `);

    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET ONE ORDER WITH ITS ITEMS - ADMIN ONLY
router.get('/:id', verifyToken, adminOnly, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT orders.*, users.full_name, users.email, users.phone
      FROM orders
      JOIN users ON orders.user_id = users.id
      WHERE orders.id = ?
    `, [req.params.id]);

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const [items] = await db.query(`
      SELECT order_items.*, products.name AS product_name
      FROM order_items
      JOIN products ON order_items.product_id = products.id
      WHERE order_items.order_id = ?
    `, [req.params.id]);

    res.json({
      success: true,
      order: orders[0],
      items
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE ORDER STATUS - ADMIN ONLY
router.put('/:id/status', verifyToken, adminOnly, async (req, res) => {
  try {
    const { order_status } = req.body;

    if (!allowedStatuses.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status.'
      });
    }

    const [result] = await db.query(
      'UPDATE orders SET order_status = ? WHERE id = ?',
      [order_status, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    res.json({
      success: true,
      message: 'Order status updated successfully.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
