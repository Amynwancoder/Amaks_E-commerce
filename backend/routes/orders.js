
const express = require('express');
const router = express.Router();
const db = require('../config/db');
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

const allowedPaymentMethods = ['bank_transfer', 'card', 'pay_on_delivery'];
const allowedPaymentStatuses = [
  'pending',
  'awaiting_verification',
  'paid',
  'pay_on_delivery',
  'refunded'
];

// CUSTOMER CHECKOUT - PLACE ORDER
router.post('/', verifyToken, async (req, res) => {
  let connection;

  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({
        success: false,
        message: 'Only customers can place orders.'
      });
    }

    const {
      items,
      delivery_address,
      customer_phone,
      payment_method = 'bank_transfer',
      payment_reference,
      payer_name,
      payment_last4
    } = req.body;

    if (!delivery_address || !delivery_address.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your delivery address.'
      });
    }

    if (!allowedPaymentMethods.includes(payment_method)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid payment method.'
      });
    }

    const cleanLast4 = payment_last4 ? String(payment_last4).trim() : '';
    if (cleanLast4 && !/^\d{4}$/.test(cleanLast4)) {
      return res.status(400).json({
        success: false,
        message: 'Payment card last 4 digits must be 4 numbers.'
      });
    }

    if (payment_method === 'card' && (!payer_name || !payer_name.trim() || !cleanLast4)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide cardholder name and valid card details.'
      });
    }

    if (
      payment_method === 'bank_transfer' &&
      (!payer_name || !payer_name.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the sender name for your bank transfer.'
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your shopping cart is empty.'
      });
    }

    // Validate and combine duplicate products
    const cartItems = new Map();

    for (const item of items) {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);

      if (
        !Number.isSafeInteger(productId) ||
        productId <= 0 ||
        !Number.isSafeInteger(quantity) ||
        quantity <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid product or quantity.'
        });
      }

      cartItems.set(
        productId,
        (cartItems.get(productId) || 0) + quantity
      );
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get customer's account type
    const [users] = await connection.query(
      `SELECT customer_type, wholesale_approved
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      throw new Error('Customer account not found.');
    }

    const customer = users[0];

    const isWholesale =
      customer.customer_type === 'wholesale' &&
      Boolean(customer.wholesale_approved);

    let totalAmount = 0;
    const orderItems = [];

    // Check products, prices and available stock
    for (const [productId, quantity] of cartItems) {
      const [products] = await connection.query(
        `SELECT id, name, retail_price, wholesale_price,
                stock_quantity, is_active
         FROM products
         WHERE id = ?
         FOR UPDATE`,
        [productId]
      );

      if (products.length === 0 || !products[0].is_active) {
        throw new Error(`Product ${productId} is unavailable.`);
      }

      const product = products[0];

      if (product.stock_quantity < quantity) {
        throw new Error(
          `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}.`
        );
      }

      const unitPrice = Number(
        isWholesale && product.wholesale_price != null
          ? product.wholesale_price
          : product.retail_price
      );

      const subtotal = unitPrice * quantity;

      totalAmount += subtotal;

      orderItems.push({
        product_id: product.id,
        quantity,
        unit_price: unitPrice,
        subtotal
      });

      // Reserve the ordered stock
      await connection.query(
        `UPDATE products
         SET stock_quantity = stock_quantity - ?
         WHERE id = ?`,
        [quantity, product.id]
      );
    }

    const paymentStatus =
      payment_method === 'card'
        ? 'paid'
        : payment_method === 'bank_transfer'
          ? payment_reference && payment_reference.trim()
            ? 'awaiting_verification'
            : 'pending'
          : 'pay_on_delivery';

    const cleanPhone = customer_phone ? String(customer_phone).trim() : null;
    const cleanPayer = payer_name ? String(payer_name).trim() : null;
    const cleanRef = payment_reference ? String(payment_reference).trim() : null;

    // Create the main order
    const [orderResult] = await connection.query(
      `INSERT INTO orders
       (user_id, total_amount, delivery_address, customer_phone,
        payment_method, payment_status, payment_reference, payer_name, payment_last4)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        totalAmount.toFixed(2),
        delivery_address.trim(),
        cleanPhone,
        payment_method,
        paymentStatus,
        cleanRef,
        cleanPayer,
        cleanLast4 || null
      ]
    );

    const orderId = orderResult.insertId;

    // Save each order item
    for (const item of orderItems) {
      await connection.query(
        `INSERT INTO order_items
         (order_id, product_id, quantity, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          item.quantity,
          item.unit_price,
          item.subtotal
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: 'Your order has been placed successfully!',
      orderId,
      totalAmount,
      paymentMethod: payment_method,
      paymentStatus
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    res.status(400).json({
      success: false,
      message: error.message || 'Unable to place your order.'
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});


// GET LOGGED-IN CUSTOMER'S OWN ORDERS
router.get('/my-orders', verifyToken, async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT id, total_amount, delivery_address, customer_phone,
              payment_method, payment_status, payment_reference, payer_name, payment_last4,
              order_status, created_at
       FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    if (orders.length > 0) {
      const orderIds = orders.map((order) => order.id);
      const [items] = await db.query(
        `SELECT oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.subtotal,
                p.name AS product_name
         FROM order_items oi
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id IN (?)`,
        [orderIds]
      );

      const itemsByOrder = new Map();
      for (const item of items) {
        if (!itemsByOrder.has(item.order_id)) {
          itemsByOrder.set(item.order_id, []);
        }
        itemsByOrder.get(item.order_id).push(item);
      }

      for (const order of orders) {
        order.items = itemsByOrder.get(order.id) || [];
      }
    }

    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// GET ALL ORDERS - ADMIN ONLY
router.get('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT orders.*, users.full_name, users.email, users.phone
      FROM orders
      JOIN users ON orders.user_id = users.id
      ORDER BY orders.created_at DESC
    `);

    if (orders.length > 0) {
      const orderIds = orders.map((order) => order.id);
      const [items] = await db.query(
        `SELECT oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.subtotal,
                p.name AS product_name
         FROM order_items oi
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id IN (?)`,
        [orderIds]
      );

      const itemsByOrder = new Map();
      for (const item of items) {
        if (!itemsByOrder.has(item.order_id)) {
          itemsByOrder.set(item.order_id, []);
        }
        itemsByOrder.get(item.order_id).push(item);
      }

      for (const order of orders) {
        order.items = itemsByOrder.get(order.id) || [];
      }
    }

    res.json({ success: true, orders });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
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
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// UPDATE ORDER STATUS - ADMIN ONLY
router.put('/:id/status', verifyToken, adminOnly, async (req, res) => {
  let connection;

  try {
    const { order_status } = req.body;

    if (!allowedStatuses.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status.'
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [orders] = await connection.query(
      'SELECT order_status FROM orders WHERE id = ? FOR UPDATE',
      [req.params.id]
    );

    if (orders.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const previousStatus = orders[0].order_status;

    if (previousStatus === 'cancelled' && order_status !== 'cancelled') {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: 'A cancelled order cannot be reopened.'
      });
    }

    // Restore stock when an order is cancelled
    if (order_status === 'cancelled' && previousStatus !== 'cancelled') {
      const [items] = await connection.query(
        `SELECT product_id, quantity
         FROM order_items
         WHERE order_id = ?`,
        [req.params.id]
      );

      for (const item of items) {
        await connection.query(
          `UPDATE products
           SET stock_quantity = stock_quantity + ?
           WHERE id = ?`,
          [item.quantity, item.product_id]
        );
      }
    }

    await connection.query(
      'UPDATE orders SET order_status = ? WHERE id = ?',
      [order_status, req.params.id]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Order status updated successfully.'
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    res.status(500).json({
      success: false,
      message: error.message
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// UPDATE ORDER PAYMENT STATUS - ADMIN ONLY
router.put('/:id/payment', verifyToken, adminOnly, async (req, res) => {
  try {
    const { payment_status } = req.body;

    if (!allowedPaymentStatuses.includes(payment_status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment status.'
      });
    }

    const [result] = await db.query(
      'UPDATE orders SET payment_status = ? WHERE id = ?',
      [payment_status, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    res.json({
      success: true,
      message: 'Payment status updated successfully.'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
