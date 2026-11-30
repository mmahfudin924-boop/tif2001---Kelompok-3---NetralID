const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const ingredientRoutes = require('./routes/ingredientRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const allowedOrigins = [
  'http://localhost:5173',
  process.env.CLIENT_URL, // URL produksi Vercel/Netlify
].filter(Boolean);

const app = express();

app.use(helmet());
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '100kb' }));

// Rate limit harus SEBELUM route auth agar berlaku
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50 }));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/ingredients', ingredientRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

module.exports = app;