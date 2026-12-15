const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const db = require('./config/db');
const { initDatabase } = require('./config/initDb');
const authRoutes = require('./routes/auth');
const categoriesRoutes = require('./routes/categories');
const customersRoutes = require('./routes/customers');
const ordersRoutes = require('./routes/orders');
const productsRoutes = require('./routes/products');
const statsRoutes = require('./routes/stats');

const app = express();
const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.warn(
    process.env.JWT_SECRETE
      ? 'Warning: JWT_SECRETE is set in backend/.env instead of JWT_SECRET. Rename it to JWT_SECRET so login and tokens work.'
      : 'Warning: JWT_SECRET is not set. Authentication endpoints will fail until it is configured.'
  );
}

const configuredOrigins = (process.env.FRONTEND_URL || '')
app.use(cors({
  origin: ["https://amaks-e-commerce-frontend.vercel.app", process.env.FRONTEND_URL, "http://localhost:5000"]
}))
app.use(express.json());

let initPromise = null;

function ensureDatabaseReady() {
  if (!initPromise) {
    initPromise = initDatabase()
      .then(() => {
        console.log('Database tables verified/ready.');
        return true;
      })
      .catch((error) => {
        initPromise = null;
        console.error('Database initialization warning:', error.message);
        throw error;
      });
  }
  return initPromise;
}

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Amaks Perfumery backend is running!'
  });
});

app.get('/api/ready', async (req, res) => {
  try {
    await ensureDatabaseReady();
    await db.query('SELECT 1 AS result');
    res.json({
      success: true,
      message: 'Backend and database are ready.'
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: error.message || 'Database unavailable.'
    });
  }
});

app.use('/api', async (req, res, next) => {
  if (req.path === '/health' || req.path === '/ready' || req.path === '/test-db') {
    return next();
  }
  try {
    await ensureDatabaseReady();
    return next();
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: error.message || 'Database unavailable.'
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/stats', statsRoutes);

app.get('/', (req, res) => {
  res.send('Welcome to Amaks Perfumery API!');
});

app.get('/api/test-db', async (req, res) => {
  try {
    await db.query('SELECT 1 AS result');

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

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found.'
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  return res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error.'
  });
});

if (require.main === module) {
  ensureDatabaseReady().then(() => {
    app.listen(PORT, () => {
      console.log(`Amaks server running on port ${PORT}`);
    });
  });
}

module.exports = app;
