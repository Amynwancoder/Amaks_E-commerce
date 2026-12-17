const db = require('./db');

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `INSERT IGNORE INTO categories (id, name, description) VALUES
    (1, 'For Her', 'Beautiful feminine fragrances'),
    (2, 'For Him', 'Bold and captivating scents'),
    (3, 'Unisex', 'Fragrances for everyone'),
    (4, 'Perfume Oils', 'Quality concentrated scents'),
    (5, 'Body Mists', 'Freshness for every day'),
    (6, 'Gift Sets', 'Thoughtful fragrance gifts')`,
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(30) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
    customer_type ENUM('retail', 'wholesale') NOT NULL DEFAULT 'retail',
    wholesale_approved BOOLEAN NOT NULL DEFAULT FALSE,
    default_delivery_address TEXT NULL,
    preferred_payment_method VARCHAR(40) NOT NULL DEFAULT 'bank_transfer',
    billing_name VARCHAR(150) NULL,
    card_last4 VARCHAR(4) NULL,
    card_brand VARCHAR(30) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT NULL,
    brand VARCHAR(100) NULL,
    size VARCHAR(50) NULL,
    retail_price DECIMAL(10, 2) NOT NULL,
    wholesale_price DECIMAL(10, 2) NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    image_url TEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_products_category
      FOREIGN KEY (category_id) REFERENCES categories(id)
      ON UPDATE CASCADE
      ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    total_amount DECIMAL(12, 2) NOT NULL,
    delivery_address TEXT NOT NULL,
    customer_phone VARCHAR(30) NULL,
    payment_method VARCHAR(40) NOT NULL DEFAULT 'bank_transfer',
    payment_status VARCHAR(40) NOT NULL DEFAULT 'pending',
    payment_reference VARCHAR(120) NULL,
    payer_name VARCHAR(150) NULL,
    payment_last4 VARCHAR(4) NULL,
    order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_user
      FOREIGN KEY (user_id) REFERENCES users(id)
      ON UPDATE CASCADE
      ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(12, 2) NOT NULL,
    CONSTRAINT fk_order_items_order
      FOREIGN KEY (order_id) REFERENCES orders(id)
      ON UPDATE CASCADE
      ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product
      FOREIGN KEY (product_id) REFERENCES products(id)
      ON UPDATE CASCADE
      ON DELETE RESTRICT
  )`
];

const MIGRATIONS = [
  {
    table: 'users',
    column: 'default_delivery_address',
    sql: 'ALTER TABLE users ADD COLUMN default_delivery_address TEXT NULL AFTER wholesale_approved'
  },
  {
    table: 'users',
    column: 'preferred_payment_method',
    sql: "ALTER TABLE users ADD COLUMN preferred_payment_method VARCHAR(40) NOT NULL DEFAULT 'bank_transfer' AFTER default_delivery_address"
  },
  {
    table: 'users',
    column: 'billing_name',
    sql: 'ALTER TABLE users ADD COLUMN billing_name VARCHAR(150) NULL AFTER preferred_payment_method'
  },
  {
    table: 'users',
    column: 'card_last4',
    sql: 'ALTER TABLE users ADD COLUMN card_last4 VARCHAR(4) NULL AFTER billing_name'
  },
  {
    table: 'users',
    column: 'card_brand',
    sql: 'ALTER TABLE users ADD COLUMN card_brand VARCHAR(30) NULL AFTER card_last4'
  },
  {
    table: 'orders',
    column: 'customer_phone',
    sql: 'ALTER TABLE orders ADD COLUMN customer_phone VARCHAR(30) NULL AFTER delivery_address'
  },
  {
    table: 'orders',
    column: 'payment_method',
    sql: "ALTER TABLE orders ADD COLUMN payment_method VARCHAR(40) NOT NULL DEFAULT 'bank_transfer' AFTER customer_phone"
  },
  {
    table: 'orders',
    column: 'payment_status',
    sql: "ALTER TABLE orders ADD COLUMN payment_status VARCHAR(40) NOT NULL DEFAULT 'pending' AFTER payment_method"
  },
  {
    table: 'orders',
    column: 'payment_reference',
    sql: 'ALTER TABLE orders ADD COLUMN payment_reference VARCHAR(120) NULL AFTER payment_status'
  },
  {
    table: 'orders',
    column: 'payer_name',
    sql: 'ALTER TABLE orders ADD COLUMN payer_name VARCHAR(150) NULL AFTER payment_reference'
  },
  {
    table: 'orders',
    column: 'payment_last4',
    sql: 'ALTER TABLE orders ADD COLUMN payment_last4 VARCHAR(4) NULL AFTER payer_name'
  }
];

/**
 * Ensures all required MySQL tables, columns, and default categories exist.
 */
async function initDatabase() {
  for (const sql of STATEMENTS) {
    await db.query(sql);
  }

  for (const migration of MIGRATIONS) {
    const [columns] = await db.query(
      `SELECT COUNT(*) AS count
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = ?
         AND COLUMN_NAME = ?`,
      [migration.table, migration.column]
    );

    if (!columns[0]?.count) {
      await db.query(migration.sql);
    }
  }
}

if (require.main === module) {
  initDatabase()
    .then(async () => {
      console.log('Database tables initialized successfully.');
      await db.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('Database initialization failed:', error.message);
      await db.end();
      process.exit(1);
    });
}

module.exports = { initDatabase };
