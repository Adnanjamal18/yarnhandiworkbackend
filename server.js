import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import {
  initDb,
  getStorageMode,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from './db.js';

const app = express();
const PORT = process.env.PORT || 5000;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'yarnhandiwork@gmail.com').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme123';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-crochet-secret-key-change-in-production';

const corsOrigins = process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== '*'
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim().replace(/\/+$/, ''))
  : '*';

app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: '6mb' }));

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    req.admin = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: getStorageMode() });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const emailMatches = String(email).trim().toLowerCase() === ADMIN_EMAIL;
  const passwordMatches = safeCompare(password, ADMIN_PASSWORD);

  if (!emailMatches || !passwordMatches) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = jwt.sign({ email: ADMIN_EMAIL, role: 'admin' }, JWT_SECRET, {
    expiresIn: '7d',
  });

  res.json({ token, admin: { email: ADMIN_EMAIL, role: 'admin' } });
});

app.get('/api/auth/me', requireAdmin, (req, res) => {
  res.json({ admin: { email: req.admin.email, role: req.admin.role } });
});

app.get('/api/products', async (req, res) => {
  try {
    const products = await getAllProducts({
      category: req.query.category,
      q: req.query.q,
    });
    res.json({ products });
  } catch (err) {
    console.error('GET /api/products error:', err);
    res.status(500).json({ error: 'Failed to load crochet catalog.' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await getProductById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Creation not found.' });
    res.json({ product });
  } catch (err) {
    console.error('GET /api/products/:id error:', err);
    res.status(500).json({ error: 'Failed to load creation.' });
  }
});

app.post('/api/products', requireAdmin, async (req, res) => {
  try {
    const { name, category, description, image_url } = req.body || {};
    if (!name || !category || !description || !image_url) {
      return res.status(400).json({
        error: 'Name, category, description, and image are required.',
      });
    }
    const created = await createProduct(req.body);
    res.status(201).json({ product: created });
  } catch (err) {
    console.error('POST /api/products error:', err);
    res.status(500).json({ error: 'Failed to add crochet creation.' });
  }
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const updated = await updateProduct(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Creation not found.' });
    res.json({ product: updated });
  } catch (err) {
    console.error('PUT /api/products/:id error:', err);
    res.status(500).json({ error: 'Failed to update creation.' });
  }
});

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await deleteProduct(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Creation not found.' });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/products/:id error:', err);
    res.status(500).json({ error: 'Failed to delete creation.' });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Yarn Handiwork API running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });

