
const express = require('express');
const cors = require('cors');
const db = require('./db');
require('dotenv').config();
const productsRoutes = require('./routes/products');
const authRoutes = require('./routes/auth');
const ordersRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 5000;
const customersRoutes = require('./routes/customers');
const statsRoutes = require('./routes/stats');

app.use(cors({
  origin: process.env.FRONTEND_URL || "https://amaks-e-commerce.vercel.app",
}));
app.use(express.json());
app.use('/api/products', productsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/customers', customersRoutes);

app.get('/', (req, res) => {
  res.send('Welcome to Amaks Perfumery API!');
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Amaks Perfumery backend is running!'
  });
});

app.get('/api/test-db', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT 1 AS result');

    res.json({
      success: true,
      message: 'Database connected successfully!'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Amaks server running on port ${PORT}`);
});
