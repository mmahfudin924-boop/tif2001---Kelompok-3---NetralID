const pool = require('../config/db');
const { isUuid } = require('../utils/ingredientValidation');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};
const audit = (actor, action, target, detail) =>
  pool.query('INSERT INTO audit_log (actor_id, action, target_id, detail) VALUES ($1,$2,$3,$4)', [
    actor, action, target, detail || null,
  ]);
const notFound = (res, what) => res.status(404).json({ message: `${what} tidak ditemukan` });

// GET /admin/reports
const listReports = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT m.id AS message_id, m.body, m.hidden, m.created_at, u.id AS author_id, u.name AS author,
              count(*)::int AS reports, max(rp.created_at) AS last_report
       FROM chat_reports rp
       JOIN chat_messages m ON m.id = rp.message_id
       JOIN users u ON u.id = m.user_id
       WHERE rp.resolved = false
       GROUP BY m.id, u.id ORDER BY last_report DESC LIMIT 100`
    );
    return res.status(200).json({ message: 'Laporan', data: r.rows });
  } catch (err) {
    return serverError(res, err);
  }
};

// PATCH /admin/chat/:id/hide  { hidden: true|false }
const hideMessage = async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Pesan');
  const hidden = req.body && req.body.hidden === false ? false : true;
  try {
    const r = await pool.query(
      'UPDATE chat_messages SET hidden = $1, hidden_by = $2 WHERE id = $3 RETURNING id',
      [hidden, hidden ? req.user.id : null, req.params.id]
    );
    if (r.rows.length === 0) return notFound(res, 'Pesan');
    if (hidden) await pool.query('UPDATE chat_reports SET resolved = true WHERE message_id = $1', [req.params.id]);
    await audit(req.user.id, hidden ? 'chat.hide' : 'chat.unhide', req.params.id);
    return res.status(200).json({ message: hidden ? 'Pesan disembunyikan' : 'Pesan dipulihkan' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Admin hanya boleh bertindak pada user biasa, dan tidak pada dirinya sendiri
const loadTarget = async (req, res) => {
  if (!isUuid(req.params.id)) { notFound(res, 'Pengguna'); return null; }
  if (req.params.id === req.user.id) {
    res.status(400).json({ message: 'Tidak bisa menindak akun sendiri' });
    return null;
  }
  const t = await pool.query('SELECT id, role FROM users WHERE id = $1', [req.params.id]);
  if (t.rows.length === 0) { notFound(res, 'Pengguna'); return null; }
  if (t.rows[0].role !== 'user' && req.user.role !== 'super_admin') {
    res.status(403).json({ message: 'Hanya super admin yang dapat menindak admin' });
    return null;
  }
  return t.rows[0];
};

// PATCH /admin/users/:id/mute  { hours: 0..720 }  (0 = cabut bisu)
const muteUser = async (req, res) => {
  const hours = Number((req.body || {}).hours);
  if (!Number.isInteger(hours) || hours < 0 || hours > 720) {
    return res.status(400).json({ message: 'Input tidak valid', errors: { hours: 'Jam harus 0 sampai 720' } });
  }
  try {
    const t = await loadTarget(req, res);
    if (!t) return null;
    await pool.query(
      `UPDATE users SET muted_until = CASE WHEN $1 = 0 THEN NULL ELSE now() + ($1 || ' hours')::interval END WHERE id = $2`,
      [hours, t.id]
    );
    await audit(req.user.id, hours === 0 ? 'user.unmute' : 'user.mute', t.id, `${hours} jam`);
    return res.status(200).json({ message: hours === 0 ? 'Bisu dicabut' : 'Pengguna dibisukan' });
  } catch (err) {
    return serverError(res, err);
  }
};

// PATCH /admin/users/:id/active  { active: true|false }
const setActive = async (req, res) => {
  const active = (req.body || {}).active;
  if (typeof active !== 'boolean') {
    return res.status(400).json({ message: 'Input tidak valid', errors: { active: 'Harus true atau false' } });
  }
  try {
    const t = await loadTarget(req, res);
    if (!t) return null;
    await pool.query('UPDATE users SET is_active = $1 WHERE id = $2', [active, t.id]);
    await audit(req.user.id, active ? 'user.activate' : 'user.block', t.id);
    return res.status(200).json({ message: active ? 'Akun diaktifkan' : 'Akun diblokir' });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { listReports, hideMessage, muteUser, setActive };