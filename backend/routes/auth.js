
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');

const router = express.Router();

const ALLOWED_PAYMENT_METHODS = ['bank_transfer', 'card', 'pay_on_delivery'];

function sanitizeUser(user) {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone || null,
    role: user.role,
    customer_type: user.customer_type,
    wholesale_approved: Boolean(user.wholesale_approved),
    default_delivery_address: user.default_delivery_address || '',
    preferred_payment_method: user.preferred_payment_method || 'bank_transfer',
    billing_name: user.billing_name || '',
    card_last4: user.card_last4 || '',
    card_brand: user.card_brand || ''
  };
}

function buildAuthResponse(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('Server configuration error: JWT_SECRET is not set.');
  }

  const token = jwt.sign(
    {
      id: user.id,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  return {
    token,
    user: sanitizeUser(user)
  };
}

function requireJwtSecret(req, res, next) {
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({
      success: false,
      message: 'Authentication is not configured.'
    });
  }

  next();
}

// USER REGISTRATION
router.post('/register', requireJwtSecret, async (req, res) => {
  try {
    const { full_name, email, phone, password, customer_type } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email and password are required.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 6 characters.'
      });
    }

    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered.'
      });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const type = customer_type === 'wholesale' ? 'wholesale' : 'retail';

    const cleanName = full_name.trim();
    const cleanEmail = email.trim().toLowerCase();

    const [result] = await db.query(
      `INSERT INTO users
      (full_name, email, phone, password_hash, customer_type)
      VALUES (?, ?, ?, ?, ?)`,
      [
        cleanName,
        cleanEmail,
        phone || null,
        password_hash,
        type
      ]
    );

    const authData = buildAuthResponse({
      id: result.insertId,
      full_name: cleanName,
      email: cleanEmail,
      role: 'customer',
      customer_type: type,
      wholesale_approved: false
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      userId: result.insertId,
      ...authData
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Registration failed.',
      error: error.message
    });
  }
});

// USER LOGIN
router.post('/login', requireJwtSecret, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const [users] = await db.query(
      'SELECT * FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const user = users[0];

    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const authData = buildAuthResponse(user);

    res.json({
      success: true,
      message: 'Login successful!',
      ...authData
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Login failed.',
      error: error.message
    });
  }
});

// CURRENT LOGGED-IN USER
router.get('/me', verifyToken, async (req, res) => {
  try {
    const [users] = await db.query(
      `SELECT id, full_name, email, phone, role, customer_type, wholesale_approved,
              default_delivery_address, preferred_payment_method, billing_name,
              card_last4, card_brand
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.'
      });
    }

    res.json({ success: true, user: sanitizeUser(users[0]) });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// UPDATE CUSTOMER PAYMENT & DELIVERY PROFILE
router.put('/payment-profile', verifyToken, async (req, res) => {
  try {
    const {
      phone,
      default_delivery_address,
      preferred_payment_method,
      billing_name,
      card_last4,
      card_brand
    } = req.body;

    const method = preferred_payment_method || 'bank_transfer';
    if (!ALLOWED_PAYMENT_METHODS.includes(method)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid payment method.'
      });
    }

    const cleanLast4 = card_last4 ? String(card_last4).trim() : '';
    if (cleanLast4 && !/^\d{4}$/.test(cleanLast4)) {
      return res.status(400).json({
        success: false,
        message: 'Card last 4 digits must be exactly 4 numbers.'
      });
    }

    const cleanPhone = phone !== undefined ? String(phone).trim() || null : null;
    const cleanAddress =
      default_delivery_address !== undefined
        ? String(default_delivery_address).trim() || null
        : null;
    const cleanBilling =
      billing_name !== undefined ? String(billing_name).trim() || null : null;
    const cleanBrand =
      card_brand !== undefined ? String(card_brand).trim() || null : null;

    await db.query(
      `UPDATE users
       SET phone = ?,
           default_delivery_address = ?,
           preferred_payment_method = ?,
           billing_name = ?,
           card_last4 = ?,
           card_brand = ?
       WHERE id = ?`,
      [
        cleanPhone,
        cleanAddress,
        method,
        cleanBilling,
        cleanLast4 || null,
        cleanLast4 ? cleanBrand || 'Card' : null,
        req.user.id
      ]
    );

    const [users] = await db.query(
      `SELECT id, full_name, email, phone, role, customer_type, wholesale_approved,
              default_delivery_address, preferred_payment_method, billing_name,
              card_last4, card_brand
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'Payment & delivery information saved.',
      user: sanitizeUser(users[0])
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Could not update payment information.'
    });
  }
});

module.exports = router;
