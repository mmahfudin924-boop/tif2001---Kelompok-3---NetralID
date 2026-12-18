const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const Sentry = require('@sentry/node');

const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const ingredientRoutes = require('./routes/ingredientRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const productRoutes = require('./routes/productRoutes');
const cashRoutes = require('./routes/cashRoutes');

const allowedOrigins = [
  'http://localhost:5173',
  process.env.CLIENT_URL, // URL produksi Vercel/Netlify
].filter(Boolean);

const app = express();

app.disable('etag');
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(helmet());
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '100kb' }));

// Rate limit harus SEBELUM route auth agar berlaku
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50 }));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/ingredients', ingredientRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/cash', cashRoutes);
app.use('/api/v1/settings', require('./routes/settingsRoutes'));
app.use('/api/v1/forum', rateLimit({ windowMs: 60 * 1000, max: 60 }))
app.use('/api/v1/forum', require('./routes/forumRoutes'));
app.use('/api/v1/account', rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
app.use('/api/v1/account', require('./routes/accountRoutes'));
app.use('/api/v1/chat', require('./routes/chatRoutes'));
app.use('/api/v1/admin', require('./routes/adminRoutes'));

Sentry.setupExpressErrorHandler(app, {
  shouldHandleError: (err) => (err.status || err.statusCode || 500) >= 500,
});
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;

  if (status >= 500) {
    console.error(err);
    return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
  }

  // Error klien (413 body terlalu besar, 400 JSON rusak, dst.)
  const messages = {
    413: 'Ukuran permintaan terlalu besar',
    400: 'Permintaan tidak valid',
  };
  return res.status(status).json({ message: messages[status] || 'Permintaan tidak valid' });
});

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || 'dev').slice(0, 7),
  });
});

module.exports = app;