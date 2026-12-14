
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');

const router = express.Router();

function buildAuthResponse(user) {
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
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      customer_type: user.customer_type,
      wholesale_approved: user.wholesale_approved
    }
  };
}

// USER REGISTRATION
router.post('/register', async (req, res) => {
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
router.post('/login', async (req, res) => {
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

module.exports = router;
