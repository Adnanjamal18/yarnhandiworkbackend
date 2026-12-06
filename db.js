import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DATA_DIR = path.join(__dirname, 'data');
const LOCAL_DB_FILE = path.join(LOCAL_DATA_DIR, 'products.json');

export const SEED_PRODUCTS = [
  {
    name: 'Sage & Cream Daisy Cardigan',
    category: 'Apparel & Cardigans',
    price: '$68',
    description:
      'Hand-crocheted granny square cardigan with dainty daisy motifs in warm cream, deep forest green, and soft teal centers. Cozy, breathable, and custom-sized to order.',
    yarn_type: '100% Combed Cotton',
    dimensions: 'Custom S / M / L / XL',
    image_url: '/samples/daisy-cardigan.svg',
    badge: 'Bestseller',
    is_featured: true,
    in_stock: true,
  },
  {
    name: 'Botanical Market Tote Bag',
    category: 'Bags & Totes',
    price: '$38',
    description:
      'Sturdy textured mesh & solid-stitch crochet tote in rich cream with dark forest green handles and a teal ribbon accent. Perfect for farmers markets, books, or beach days.',
    yarn_type: 'Organic Mercerized Cotton',
    dimensions: '36cm x 38cm (strap 28cm)',
    image_url: '/samples/market-tote.svg',
    badge: 'Handmade',
    is_featured: true,
    in_stock: true,
  },
  {
    name: 'Mochi the Mint Bunny',
    category: 'Amigurumi & Plushies',
    price: '$29',
    description:
      'Ultra-soft amigurumi bunny crafted with velvety chenille yarn, wearing a tiny forest-green scarf. Safe embroidered eyes and huggable stuffing.',
    yarn_type: 'Velvet Chenille & Cotton',
    dimensions: '22cm tall',
    image_url: '/samples/mint-bunny.svg',
    badge: 'Cute Pick',
    is_featured: true,
    in_stock: true,
  },
  {
    name: 'Evergreen Tulip Bouquet',
    category: 'Floral & Gifts',
    price: '$34',
    description:
      'A forever bouquet of 5 hand-stitched cream and teal tulips with dark green leaves, wrapped in kraft paper and tied with twine. Never wilts!',
    yarn_type: '4-Ply Milk Cotton',
    dimensions: '30cm bouquet height',
    image_url: '/samples/tulip-bouquet.svg',
    badge: 'Gift Ready',
    is_featured: true,
    in_stock: true,
  },
  {
    name: 'Checkered Teal & Cream Coasters (Set of 4)',
    category: 'Home Decor',
    price: '$18',
    description:
      'Thick, absorbent crochet coasters in a timeless cream, dark green, and teal checkerboard weave. Adds a cozy handmade touch to any coffee table.',
    yarn_type: '100% Cotton',
    dimensions: '11cm x 11cm each',
    image_url: '/samples/coasters.svg',
    badge: 'Ready to Ship',
    is_featured: false,
    in_stock: true,
  },
  {
    name: 'Ruffled Cloud Bucket Hat',
    category: 'Apparel & Cardigans',
    price: '$32',
    description:
      'Lightweight, airy crochet bucket hat with a gentle wavy brim in cream and forest green trim. Folds easily into your bag for sunny walks.',
    yarn_type: 'Breathable Cotton Blend',
    dimensions: 'Adult One Size (56-58cm)',
    image_url: '/samples/bucket-hat.svg',
    badge: 'Handmade',
    is_featured: false,
    in_stock: true,
  },
  {
    name: 'Forest Frog AirPods / Coin Pouch',
    category: 'Bags & Totes',
    price: '$16',
    description:
      'Adorable little frog pouch with a wooden button clasp, sized just right for earbuds, lip balm, or coins. Hooks onto your tote or keys.',
    yarn_type: 'Milk Cotton',
    dimensions: '9cm x 8cm',
    image_url: '/samples/frog-pouch.svg',
    badge: 'Cute Pick',
    is_featured: false,
    in_stock: true,
  },
  {
    name: 'Heirloom Scallop Throw Blanket',
    category: 'Home Decor',
    price: '$95',
    description:
      'A dreamy, heirloom-quality lap blanket with cream waffle stitches, dark green border, and delicate teal scalloped edging.',
    yarn_type: 'Anti-Pill Merino & Cotton',
    dimensions: '110cm x 140cm',
    image_url: '/samples/throw-blanket.svg',
    badge: 'Made to Order',
    is_featured: false,
    in_stock: true,
  },
];

let pool = null;
let storageMode = 'local-json';

function readLocalProducts() {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_DB_FILE)) {
    const seeded = SEED_PRODUCTS.map((p, idx) => ({
      id: idx + 1,
      ...p,
      created_at: new Date().toISOString(),
    }));
    fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }
  const raw = fs.readFileSync(LOCAL_DB_FILE, 'utf-8');
  return JSON.parse(raw);
}

function writeLocalProducts(products) {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(products, null, 2), 'utf-8');
}

export async function initDb() {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    storageMode = 'local-json';
    readLocalProducts();
    console.log('Storage: Local JSON fallback (backend/data/products.json). Set DATABASE_URL for Neon PostgreSQL.');
    return;
  }

  pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
      ? false
      : { rejectUnauthorized: false },
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price TEXT NOT NULL DEFAULT 'Made to Order',
      description TEXT NOT NULL,
      yarn_type TEXT DEFAULT '100% Soft Cotton Yarn',
      dimensions TEXT DEFAULT '',
      image_url TEXT NOT NULL,
      badge TEXT DEFAULT 'Handmade',
      is_featured BOOLEAN DEFAULT false,
      in_stock BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  const countResult = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if (countResult.rows[0].count === 0) {
    for (const item of SEED_PRODUCTS) {
      await pool.query(
        `INSERT INTO products (name, category, price, description, yarn_type, dimensions, image_url, badge, is_featured, in_stock)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          item.name,
          item.category,
          item.price,
          item.description,
          item.yarn_type,
          item.dimensions,
          item.image_url,
          item.badge,
          item.is_featured,
          item.in_stock,
        ]
      );
    }
    console.log('Seeded Neon PostgreSQL with starter crochet creations.');
  }

  storageMode = 'postgres';
  console.log('Storage: Connected to PostgreSQL (Neon).');
}

export function getStorageMode() {
  return storageMode;
}

export async function getAllProducts({ category, q } = {}) {
  if (storageMode === 'postgres') {
    const conditions = [];
    const values = [];
    if (category && category !== 'All') {
      values.push(category);
      conditions.push(`category = $${values.length}`);
    }
    if (q && q.trim()) {
      values.push(`%${q.trim()}%`);
      conditions.push(`(name ILIKE $${values.length} OR description ILIKE $${values.length} OR category ILIKE $${values.length})`);
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await pool.query(`SELECT * FROM products ${whereClause} ORDER BY is_featured DESC, created_at DESC, id DESC`, values);
    return res.rows;
  }

  let items = readLocalProducts();
  if (category && category !== 'All') {
    items = items.filter((p) => p.category === category);
  }
  if (q && q.trim()) {
    const query = q.trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
    );
  }
  return items.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || b.id - a.id);
}

export async function getProductById(id) {
  const numId = Number(id);
  if (Number.isNaN(numId)) return null;

  if (storageMode === 'postgres') {
    const res = await pool.query('SELECT * FROM products WHERE id = $1', [numId]);
    return res.rows[0] || null;
  }

  const items = readLocalProducts();
  return items.find((p) => p.id === numId) || null;
}

export async function createProduct(data) {
  const payload = {
    name: String(data.name || '').trim(),
    category: String(data.category || 'Custom Crochet').trim(),
    price: String(data.price || 'Made to Order').trim(),
    description: String(data.description || '').trim(),
    yarn_type: String(data.yarn_type || '100% Soft Cotton Yarn').trim(),
    dimensions: String(data.dimensions || '').trim(),
    image_url: String(data.image_url || '/samples/tulip-bouquet.svg').trim(),
    badge: String(data.badge || 'Handmade').trim(),
    is_featured: Boolean(data.is_featured),
    in_stock: data.in_stock !== undefined ? Boolean(data.in_stock) : true,
  };

  if (storageMode === 'postgres') {
    const res = await pool.query(
      `INSERT INTO products (name, category, price, description, yarn_type, dimensions, image_url, badge, is_featured, in_stock)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        payload.name,
        payload.category,
        payload.price,
        payload.description,
        payload.yarn_type,
        payload.dimensions,
        payload.image_url,
        payload.badge,
        payload.is_featured,
        payload.in_stock,
      ]
    );
    return res.rows[0];
  }

  const items = readLocalProducts();
  const nextId = items.length ? Math.max(...items.map((p) => p.id)) + 1 : 1;
  const created = { id: nextId, ...payload, created_at: new Date().toISOString() };
  items.push(created);
  writeLocalProducts(items);
  return created;
}

export async function updateProduct(id, data) {
  const numId = Number(id);
  if (Number.isNaN(numId)) return null;

  const existing = await getProductById(numId);
  if (!existing) return null;

  const updated = {
    name: data.name !== undefined ? String(data.name).trim() : existing.name,
    category: data.category !== undefined ? String(data.category).trim() : existing.category,
    price: data.price !== undefined ? String(data.price).trim() : existing.price,
    description: data.description !== undefined ? String(data.description).trim() : existing.description,
    yarn_type: data.yarn_type !== undefined ? String(data.yarn_type).trim() : existing.yarn_type,
    dimensions: data.dimensions !== undefined ? String(data.dimensions).trim() : existing.dimensions,
    image_url: data.image_url !== undefined ? String(data.image_url).trim() : existing.image_url,
    badge: data.badge !== undefined ? String(data.badge).trim() : existing.badge,
    is_featured: data.is_featured !== undefined ? Boolean(data.is_featured) : existing.is_featured,
    in_stock: data.in_stock !== undefined ? Boolean(data.in_stock) : existing.in_stock,
  };

  if (storageMode === 'postgres') {
    const res = await pool.query(
      `UPDATE products
       SET name = $1, category = $2, price = $3, description = $4, yarn_type = $5,
           dimensions = $6, image_url = $7, badge = $8, is_featured = $9, in_stock = $10
       WHERE id = $11
       RETURNING *`,
      [
        updated.name,
        updated.category,
        updated.price,
        updated.description,
        updated.yarn_type,
        updated.dimensions,
        updated.image_url,
        updated.badge,
        updated.is_featured,
        updated.in_stock,
        numId,
      ]
    );
    return res.rows[0];
  }

  const items = readLocalProducts();
  const idx = items.findIndex((p) => p.id === numId);
  items[idx] = { ...existing, ...updated };
  writeLocalProducts(items);
  return items[idx];
}

export async function deleteProduct(id) {
  const numId = Number(id);
  if (Number.isNaN(numId)) return false;

  if (storageMode === 'postgres') {
    const res = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [numId]);
    return res.rowCount > 0;
  }

  const items = readLocalProducts();
  const next = items.filter((p) => p.id !== numId);
  if (next.length === items.length) return false;
  writeLocalProducts(next);
  return true;
}

