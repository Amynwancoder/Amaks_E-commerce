
const express = require('express');
const cors = require('cors');
const db = require('./db');
const { initDatabase } = require('./initDb');
require('dotenv').config();
const productsRoutes = require('./routes/products');
const authRoutes = require('./routes/auth');
const ordersRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 5000;
const customersRoutes = require('./routes/customers');
const statsRoutes = require('./routes/stats');

const allowedOrigins = (
  process.env.FRONTEND_URL || 'https://amaks-e-commerce.vercel.app'
)
  .split(',')
  .map(origin => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (process.env.VERCEL_URL) {
  allowedOrigins.push(`https://${process.env.VERCEL_URL}`);
}

if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173');
}

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  }
}));
app.use(express.json());

let initPromise = null;

function ensureDatabaseReady() {
  if (!initPromise) {
    initPromise = initDatabase()
      .then(() => {
        console.log('Database tables verified/ready.');
      })
      .catch((error) => {
        initPromise = null;
        console.error('Database initialization warning:', error.message);
      });
  }
  return initPromise;
}

app.use('/api', async (req, res, next) => {
  await ensureDatabaseReady();
  next();
});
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

if (require.main === module) {
  ensureDatabaseReady().then(() => {
    app.listen(PORT, () => {
      console.log(`Amaks server running on port ${PORT}`);
    });
  });
}

module.exports = app;
