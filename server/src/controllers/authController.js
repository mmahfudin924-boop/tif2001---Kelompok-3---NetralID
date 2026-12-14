const { hashPassword, comparePassword, generateToken } = require('../utils/auth');
const pool = require('../config/db');
const { verifyCaptcha } = require('../services/captcha');
const { issueCode, checkCode, RESEND_SECONDS } = require('../services/verification');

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
    // Password yang seluruhnya spasi dianggap kosong
    if (password.trim() === '') {
      return res.status(400).json({ message: 'Password tidak boleh hanya berisi spasi' });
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
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name.trim(), email, hashed]
    );
    const user = result.rows[0];

    // Bila email gagal terkirim, akun tetap ada dan pengguna bisa meminta kirim ulang
    try {
      await issueCode(user);
    } catch (mailErr) {
      console.error(mailErr);
    }

    return res.status(201).json({
      message: 'Registrasi berhasil. Cek email Anda untuk kode verifikasi.',
      data: { email: user.email },
    });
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
    if (user.email_verified === false) {
      return res.status(403).json({ message: 'Email belum diverifikasi', code: 'EMAIL_NOT_VERIFIED' });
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

// POST /api/v1/auth/verify-email  { email, code }
const verifyEmail = async (req, res) => {
  try {
    const email = normalizeEmail((req.body || {}).email);
    const code = (req.body || {}).code;
    if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ message: 'Kode harus 6 digit angka' });
    }

    const u = await pool.query('SELECT id, email_verified FROM users WHERE lower(email) = $1', [email]);
    const user = u.rows[0];

    // Pesan sama untuk akun tidak ada dan kode salah (tidak membocorkan keberadaan akun)
    const ok = user && !user.email_verified ? await checkCode(user.id, code) : false;
    if (!ok) {
      return res.status(400).json({ message: 'Kode salah atau sudah kedaluwarsa' });
    }
    return res.status(200).json({ message: 'Email terverifikasi. Silakan masuk.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /api/v1/auth/resend-code  { email }  (respons selalu sama)
const resendCode = async (req, res) => {
  const generic = { message: 'Jika email terdaftar, kode baru telah dikirim.' };
  try {
    const email = normalizeEmail((req.body || {}).email);
    if (!email) return res.status(400).json({ message: 'Email wajib diisi' });

    const u = await pool.query('SELECT id, email, email_verified FROM users WHERE lower(email) = $1', [email]);
    const user = u.rows[0];
    if (user && !user.email_verified) {
      const last = await pool.query('SELECT last_sent_at FROM email_verifications WHERE user_id = $1', [user.id]);
      const since = last.rows[0] ? (Date.now() - new Date(last.rows[0].last_sent_at)) / 1000 : Infinity;
      if (since >= RESEND_SECONDS) await issueCode(user);
    }
    return res.status(200).json(generic);
  } catch (err) {
    console.error(err);
    return res.status(200).json(generic);
  }
};

module.exports = { register, login, verifyEmail, resendCode };