const pool = require('../config/db');
const { verifyToken: verifyJwt } = require('../utils/auth');

const verifyToken = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token tidak ditemukan' });
  }

  let payload;
  try {
    payload = verifyJwt(header.split(' ')[1]);
  } catch {
    return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
  }

  try {
    // Peran dan status dibaca dari database, bukan dari JWT, agar perubahan langsung berlaku
    const r = await pool.query('SELECT role, is_active FROM users WHERE id = $1', [payload.id]);
    if (r.rows.length === 0) {
      return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
    }
    if (!r.rows[0].is_active) {
      // 403 (bukan 401): klien mengartikan 401 sebagai sesi habis lalu logout otomatis
      return res.status(403).json({ message: 'Akun dinonaktifkan' });
    }
    req.user = { id: payload.id, role: r.rows[0].role };
    return next();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
  }
};

module.exports = verifyToken;