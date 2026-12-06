const pool = require('../config/db');
const storage = require('../services/storage');
const { hashPassword, comparePassword } = require('../utils/auth');
const { detectImageType, EXTENSIONS } = require('../utils/imageSignature');
const { validateProfile, validatePassword } = require('../utils/accountValidation');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};

// Hanya field yang aman dikirim ke klien (tanpa password)
const publicUser = (r) => ({
  id: r.id,
  name: r.name,
  email: r.email,
  avatar_url: r.avatar_url || null,
});

const wrongPassword = (res, message) =>
  // 400, bukan 401: klien mengartikan 401 sebagai sesi habis lalu logout otomatis
  res.status(400).json({ message: 'Input tidak valid', errors: { current_password: message } });

// GET /api/v1/account
const me = async (req, res) => {
  try {
    const r = await pool.query('SELECT id, name, email, avatar_url FROM users WHERE id = $1', [req.user.id]);
    if (r.rows.length === 0) return res.status(404).json({ message: 'Akun tidak ditemukan' });
    return res.status(200).json({ message: 'Akun', data: publicUser(r.rows[0]) });
  } catch (err) {
    return serverError(res, err);
  }
};

// PUT /api/v1/account  { name, email, current_password? }
const updateProfile = async (req, res) => {
  const { errors, data } = validateProfile(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });

  try {
    const cur = await pool.query('SELECT email, password FROM users WHERE id = $1', [req.user.id]);
    if (cur.rows.length === 0) return res.status(404).json({ message: 'Akun tidak ditemukan' });

    // Mengganti email wajib membuktikan password saat ini
    if (data.email !== cur.rows[0].email) {
      const ok =
        data.current_password && (await comparePassword(data.current_password, cur.rows[0].password));
      if (!ok) return wrongPassword(res, 'Password saat ini salah (wajib untuk mengganti email)');
    }

    const r = await pool.query(
      'UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING id, name, email, avatar_url',
      [data.name, data.email, req.user.id]
    );
    return res.status(200).json({ message: 'Akun diperbarui', data: publicUser(r.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Email sudah dipakai', errors: { email: 'Email sudah dipakai' } });
    }
    return serverError(res, err);
  }
};

// PUT /api/v1/account/password  { current_password, new_password }
const changePassword = async (req, res) => {
  const { errors, data } = validatePassword(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });

  try {
    const cur = await pool.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    if (cur.rows.length === 0) return res.status(404).json({ message: 'Akun tidak ditemukan' });

    if (!(await comparePassword(data.current_password, cur.rows[0].password))) {
      return wrongPassword(res, 'Password saat ini salah');
    }

    const hash = await hashPassword(data.new_password);
    await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hash, req.user.id]);
    return res.status(200).json({ message: 'Password diubah' });
  } catch (err) {
    return serverError(res, err);
  }
};

// POST /api/v1/account/avatar  (multipart/form-data, kolom "image")
const uploadAvatar = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Berkas gambar wajib diunggah di kolom "image"' });
  }

  // Isi berkas harus benar-benar gambar dan cocok dengan tipe yang dikirim klien
  const realType = detectImageType(req.file.buffer);
  if (!realType || realType !== req.file.mimetype) {
    return res.status(400).json({ message: 'Isi berkas bukan gambar JPEG, PNG, atau WebP yang valid' });
  }

  try {
    const old = await pool.query('SELECT avatar_url FROM users WHERE id = $1', [req.user.id]);
    if (old.rows.length === 0) return res.status(404).json({ message: 'Akun tidak ditemukan' });
    const oldUrl = old.rows[0].avatar_url;

    const path = `avatars/${req.user.id}-${Date.now()}.${EXTENSIONS[realType]}`;
    const url = await storage.uploadImage({ buffer: req.file.buffer, contentType: realType, path });

    let updated;
    try {
      updated = await pool.query(
        'UPDATE users SET avatar_url = $1 WHERE id = $2 RETURNING id, name, email, avatar_url',
        [url, req.user.id]
      );
    } catch (dbError) {
      await storage.removeByUrl(url).catch(() => {}); // jangan tinggalkan file yatim
      throw dbError;
    }

    // Foto lama dibersihkan setelah yang baru tersimpan; kegagalannya tidak menggagalkan permintaan
    if (oldUrl) await storage.removeByUrl(oldUrl).catch((e) => console.error(e));

    return res.status(200).json({ message: 'Foto profil diperbarui', data: publicUser(updated.rows[0]) });
  } catch (err) {
    return serverError(res, err);
  }
};

// DELETE /api/v1/account/avatar
const removeAvatar = async (req, res) => {
  try {
    const old = await pool.query('SELECT avatar_url FROM users WHERE id = $1', [req.user.id]);
    if (old.rows.length === 0) return res.status(404).json({ message: 'Akun tidak ditemukan' });
    const oldUrl = old.rows[0].avatar_url;

    const updated = await pool.query(
      'UPDATE users SET avatar_url = NULL WHERE id = $1 RETURNING id, name, email, avatar_url',
      [req.user.id]
    );
    if (oldUrl) await storage.removeByUrl(oldUrl).catch((e) => console.error(e));

    return res.status(200).json({ message: 'Foto profil dihapus', data: publicUser(updated.rows[0]) });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { me, updateProfile, changePassword, uploadAvatar, removeAvatar };