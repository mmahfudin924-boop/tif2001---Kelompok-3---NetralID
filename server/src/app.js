const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const allowedOrigins = [
  'http://localhost:5173',
  process.env.CLIENT_URL,   // URL produksi Vercel/Netlify, isi di .env dan dashboard Render
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.json({limit: '100kb'}));

app.use('/api/v1/categories', require('./routes/categoryRoutes'));
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/ingredients', require('./routes/ingredientRoutes'));
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50 }));

module.exports = app;