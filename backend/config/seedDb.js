const bcrypt = require('bcryptjs');
const db = require('./db');
const { initDatabase } = require('./initDb');

const SAMPLE_PRODUCTS = [
  {
    category: 'For Her',
    name: 'Velvet Rose Eau de Parfum',
    description: 'Warm damask rose layered with white musk and Madagascar vanilla.',
    brand: 'Amaks Signature',
    size: '100ml',
    retail_price: 28500,
    wholesale_price: 23000,
    stock_quantity: 25,
    image_url: '/images/products/for-her.jpg'
  },
  {
    category: 'For Her',
    name: 'Jasmine Bloom Reserve',
    description: 'Radiant jasmine sambac, pear blossom, and soft cashmere wood.',
    brand: 'Amaks Signature',
    size: '50ml',
    retail_price: 21000,
    wholesale_price: 17000,
    stock_quantity: 18,
    image_url: '/images/products/for-her.jpg'
  },
  {
    category: 'For Him',
    name: 'Obsidian Oud Intense',
    description: 'Smoky agarwood blended with black pepper, leather, and amber.',
    brand: 'Amaks Royale',
    size: '100ml',
    retail_price: 34000,
    wholesale_price: 27500,
    stock_quantity: 20,
    image_url: '/images/products/for-him.jpg'
  },
  {
    category: 'For Him',
    name: 'Cedar & Bergamot Noir',
    description: 'Crisp Calabrian bergamot grounded by Atlas cedar and vetiver.',
    brand: 'Amaks Royale',
    size: '100ml',
    retail_price: 26500,
    wholesale_price: 21500,
    stock_quantity: 30,
    image_url: '/images/products/for-him.jpg'
  },
  {
    category: 'Unisex',
    name: 'Amber Saffron Elixir',
    description: 'Golden saffron threads resting on creamy sandalwood and ambergris.',
    brand: 'Amaks Atelier',
    size: '100ml',
    retail_price: 38000,
    wholesale_price: 31000,
    stock_quantity: 15,
    image_url: '/images/products/unisex.jpg'
  },
  {
    category: 'Unisex',
    name: 'Citrus Neroli Breeze',
    description: 'Sunlit neroli, mandarin zest, and clean white cedar.',
    brand: 'Amaks Atelier',
    size: '75ml',
    retail_price: 24000,
    wholesale_price: 19500,
    stock_quantity: 22,
    image_url: '/images/products/unisex.jpg'
  },
  {
    category: 'Perfume Oils',
    name: 'Royal Musk Pure Oil',
    description: 'Alcohol-free concentrated white musk and powdery iris oil.',
    brand: 'Amaks Essence',
    size: '15ml',
    retail_price: 12500,
    wholesale_price: 9500,
    stock_quantity: 40,
    image_url: '/images/products/perfume-oil.jpg'
  },
  {
    category: 'Perfume Oils',
    name: 'Arabian Honey Oud Oil',
    description: 'Rich golden honey, warm oud, and spiced tonka bean oil.',
    brand: 'Amaks Essence',
    size: '25ml',
    retail_price: 16500,
    wholesale_price: 13000,
    stock_quantity: 32,
    image_url: '/images/products/perfume-oil.jpg'
  },
  {
    category: 'Body Mists',
    name: 'Vanilla Coconut Mist',
    description: 'Light everyday mist with toasted coconut and whipped vanilla.',
    brand: 'Amaks Daily',
    size: '250ml',
    retail_price: 9500,
    wholesale_price: 7500,
    stock_quantity: 45,
    image_url: '/images/products/body-mist.jpg'
  },
  {
    category: 'Body Mists',
    name: 'Pink Peony Splash',
    description: 'Fresh peony petals, red berries, and dewy citrus.',
    brand: 'Amaks Daily',
    size: '250ml',
    retail_price: 9500,
    wholesale_price: 7500,
    stock_quantity: 38,
    image_url: '/images/products/body-mist.jpg'
  },
  {
    category: 'Gift Sets',
    name: 'Amaks Signature Discovery Set',
    description: 'Curated coffret featuring four 15ml signature fragrances.',
    brand: 'Amaks Signature',
    size: '4 x 15ml',
    retail_price: 32000,
    wholesale_price: 26000,
    stock_quantity: 14,
    image_url: '/images/products/gift-set.jpg'
  },
  {
    category: 'Gift Sets',
    name: 'Luxury Duo Fragrance Box',
    description: 'Paired For Her and For Him Eau de Parfum gift box.',
    brand: 'Amaks Royale',
    size: '2 x 50ml',
    retail_price: 45000,
    wholesale_price: 37000,
    stock_quantity: 12,
    image_url: '/images/products/gift-set.jpg'
  }
];

async function seedDatabase() {
  await initDatabase();

  const [categoryRows] = await db.query('SELECT id, name FROM categories');
  const categoryMap = new Map(
    categoryRows.map((row) => [row.name.toLowerCase(), row.id])
  );

  let insertedProducts = 0;
  let skippedProducts = 0;

  for (const item of SAMPLE_PRODUCTS) {
    const categoryId = categoryMap.get(item.category.toLowerCase());
    if (!categoryId) {
      throw new Error(`Missing category: ${item.category}`);
    }

    const [existing] = await db.query(
      'SELECT id, image_url FROM products WHERE name = ? LIMIT 1',
      [item.name]
    );

    if (existing.length > 0) {
      const currentUrl = existing[0].image_url || '';
      if (!currentUrl || currentUrl.includes('bing.com/images/search')) {
        await db.query('UPDATE products SET image_url = ? WHERE id = ?', [
          item.image_url,
          existing[0].id
        ]);
      }
      skippedProducts += 1;
      continue;
    }

    await db.query(
      `INSERT INTO products
       (category_id, name, description, brand, size, retail_price,
        wholesale_price, stock_quantity, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        categoryId,
        item.name,
        item.description,
        item.brand,
        item.size,
        item.retail_price,
        item.wholesale_price,
        item.stock_quantity,
        item.image_url
      ]
    );
    insertedProducts += 1;
  }

  let createdAdmin = false;
  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || 'admin@amaksperfumery.com'
  )
    .trim()
    .toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AmaksAdmin123!';

  const [existingAdmins] = await db.query(
    "SELECT id, email FROM users WHERE role = 'admin' LIMIT 1"
  );

  if (existingAdmins.length === 0) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await db.query(
      `INSERT INTO users
       (full_name, email, phone, password_hash, role, customer_type, wholesale_approved)
       VALUES (?, ?, ?, ?, 'admin', 'retail', FALSE)`,
      ['Amaks Administrator', adminEmail, '08036639924', passwordHash]
    );
    createdAdmin = true;
  }

  return {
    insertedProducts,
    skippedProducts,
    createdAdmin,
    adminEmail: createdAdmin ? adminEmail : existingAdmins[0].email
  };
}

if (require.main === module) {
  seedDatabase()
    .then(async (summary) => {
      console.log('Database seeded successfully:', summary);
      await db.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('Database seeding failed:', error.message);
      await db.end();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
