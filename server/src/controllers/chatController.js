const pool = require('../config/db');
const { isUuid } = require('../utils/ingredientValidation');
const { validateChat, validateReason } = require('../utils/chatValidation');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};

// GET /api/v1/chat?after=ISO
const list = async (req, res) => {
  const after = req.query.after;
  if (after !== undefined && Number.isNaN(Date.parse(after))) {
    return res.status(400).json({ message: 'Parameter after tidak valid' });
  }
  try {
    const r = await pool.query(
      `SELECT m.id, m.body, m.created_at, u.name AS author, (m.user_id = $1) AS mine
       FROM chat_messages m JOIN users u ON u.id = m.user_id
       WHERE m.hidden = false AND ($2::timestamptz IS NULL OR m.created_at > $2::timestamptz)
       ORDER BY m.created_at DESC LIMIT 50`,
      [req.user.id, after || null]
    );
    return res.status(200).json({ message: 'Chat', data: r.rows.reverse() });
  } catch (err) {
    return serverError(res, err);
  }
};

// POST /api/v1/chat
const send = async (req, res) => {
  const { errors, data } = validateChat(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    const u = await pool.query('SELECT muted_until FROM users WHERE id = $1', [req.user.id]);
    const until = u.rows[0] && u.rows[0].muted_until;
    if (until && new Date(until) > new Date()) {
      return res.status(403).json({ message: 'Anda sedang dibisukan oleh admin' });
    }
    const r = await pool.query('INSERT INTO chat_messages (user_id, body) VALUES ($1,$2) RETURNING id', [
      req.user.id,
      data.body,
    ]);
    return res.status(201).json({ message: 'Terkirim', data: { id: r.rows[0].id } });
  } catch (err) {
    return serverError(res, err);
  }
};

// POST /api/v1/chat/:id/report
const report = async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ message: 'Pesan tidak ditemukan' });
  const { errors, data } = validateReason(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    const m = await pool.query('SELECT user_id FROM chat_messages WHERE id = $1 AND hidden = false', [req.params.id]);
    if (m.rows.length === 0) return res.status(404).json({ message: 'Pesan tidak ditemukan' });
    if (m.rows[0].user_id === req.user.id) {
      return res.status(400).json({ message: 'Tidak bisa melaporkan pesan sendiri' });
    }
    await pool.query(
      `INSERT INTO chat_reports (message_id, reporter_id, reason) VALUES ($1,$2,$3)
       ON CONFLICT (message_id, reporter_id) DO NOTHING`,
      [req.params.id, req.user.id, data.reason]
    );
    return res.status(201).json({ message: 'Laporan diterima' });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { list, send, report };