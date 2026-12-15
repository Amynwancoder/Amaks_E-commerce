
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/authMiddleware');

// GET ALL PRODUCTS
router.get('/', async (req, res) => {
  try {
    const [products] = await db.query(`
      SELECT products.*, categories.name AS category_name
      FROM products
      LEFT JOIN categories ON products.category_id = categories.id
      WHERE products.is_active = TRUE
    `);

    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ADD PRODUCT - ADMIN ONLY
router.post('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const {
      category_id, name, description, brand, size,
      retail_price, wholesale_price, stock_quantity, image_url
    } = req.body;

    if (!category_id || !name || retail_price === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Category, product name and retail price are required.'
      });
    }

    const [result] = await db.query(
      `INSERT INTO products
      (category_id, name, description, brand, size, retail_price,
       wholesale_price, stock_quantity, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        category_id, name, description || null, brand || null,
        size || null, retail_price, wholesale_price || null,
        stock_quantity || 0, image_url || null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Product added successfully.',
      productId: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ success: false, message: 'Invalid category selected.' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE PRODUCT - ADMIN ONLY
router.put('/:id', verifyToken, adminOnly, async (req, res) => {
  try {
    const {
      category_id, name, description, brand, size,
      retail_price, wholesale_price, stock_quantity, image_url
    } = req.body;

    if (!category_id || !name || retail_price === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Category, product name and retail price are required.'
      });
    }

    const [result] = await db.query(
      `UPDATE products SET
      category_id = ?, name = ?, description = ?, brand = ?,
      size = ?, retail_price = ?, wholesale_price = ?,
      stock_quantity = ?, image_url = ?
      WHERE id = ? AND is_active = TRUE`,
      [
        category_id, name, description || null, brand || null, size || null,
        retail_price, wholesale_price ?? null, stock_quantity || 0,
        image_url || null, req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    res.json({ success: true, message: 'Product updated successfully.' });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ success: false, message: 'Invalid category selected.' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE PRODUCT - ADMIN ONLY (SOFT DELETE)
router.delete('/:id', verifyToken, adminOnly, async (req, res) => {
  try {
    const [result] = await db.query(
      'UPDATE products SET is_active = FALSE WHERE id = ?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    res.json({ success: true, message: 'Product removed successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
