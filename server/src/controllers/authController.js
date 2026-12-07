const { hashPassword, comparePassword, generateToken } = require('../utils/auth');
const pool = require('../config/db');
const { verifyCaptcha } = require('../services/captcha');

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

const register = async (req, res) => {
  try {
    const { name, password } = req.body || {};
    const email = normalizeEmail((req.body || {}).email);

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi' });
    }
    if (typeof name !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Data tidak valid' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password minimal 8 karakter' });
    }
    if (password.length > 72) {
      return res.status(400).json({ message: 'Password maksimal 72 karakter' });
    }

    // CAPTCHA: sebelum menyentuh database
    const captchaOk = await verifyCaptcha((req.body || {}).captchaToken, req.ip);
    if (!captchaOk) {
      return res.status(400).json({ message: 'Verifikasi CAPTCHA gagal, coba lagi' });
    }

    const existing = await pool.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'Email sudah terdaftar' });
    }

    const hashed = await hashPassword(password);
    const result = await pool.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email, role, created_at',
      [name.trim(), email, hashed]
    );

    return res.status(201).json({ message: 'Registrasi berhasil', data: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

const login = async (req, res) => {
  try {
    const { password } = req.body || {};
    const email = normalizeEmail((req.body || {}).email);

    if (!email || !password) {
      return res.status(400).json({ message: 'Email dan password wajib diisi' });
    }
    if (typeof password !== 'string') {
      return res.status(400).json({ message: 'Data tidak valid' });
    }

    // CAPTCHA: sebelum menyentuh database
    const captchaOk = await verifyCaptcha((req.body || {}).captchaToken, req.ip);
    if (!captchaOk) {
      return res.status(400).json({ message: 'Verifikasi CAPTCHA gagal, coba lagi' });
    }

    const result = await pool.query('SELECT * FROM users WHERE lower(email) = $1', [email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    const match = await comparePassword(password, user.password);
    if (!match) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    // Setelah password cocok, agar status akun tidak bocor ke orang yang tidak tahu password
    if (user.is_active === false) {
      return res.status(403).json({ message: 'Akun dinonaktifkan' });
    }

    const token = generateToken(user);

    return res.status(200).json({
      message: 'Login berhasil',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

module.exports = { register, login };