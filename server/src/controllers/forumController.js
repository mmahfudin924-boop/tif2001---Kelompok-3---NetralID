const pool = require('../config/db');
const { isUuid } = require('../utils/ingredientValidation');
const { validateTopic, validateReply } = require('../utils/forumValidation');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};
const notFound = (res) => res.status(404).json({ message: 'Topik tidak ditemukan' });

// GET /api/v1/forum?page=1
const listTopics = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = 10;
  try {
    const total = await pool.query('SELECT count(*)::int AS n FROM forum_topics');
    const rows = await pool.query(
      `SELECT t.id, t.title, left(t.body, 160) AS preview, t.created_at,
              u.name AS author, (t.user_id = $1) AS mine,
              (SELECT count(*)::int FROM forum_replies r WHERE r.topic_id = t.id) AS replies
       FROM forum_topics t JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC LIMIT $2 OFFSET $3`,
      [req.user.id, limit, (page - 1) * limit]
    );
    const totalRows = total.rows[0].n;
    return res.status(200).json({
      message: 'Daftar topik',
      data: rows.rows,
      meta: { totalRows, totalPages: Math.max(1, Math.ceil(totalRows / limit)), currentPage: page, limit },
    });
  } catch (err) {
    return serverError(res, err);
  }
};

const createTopic = async (req, res) => {
  const { errors, data } = validateTopic(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    const r = await pool.query(
      'INSERT INTO forum_topics (user_id, title, body) VALUES ($1,$2,$3) RETURNING id',
      [req.user.id, data.title, data.body]
    );
    return res.status(201).json({ message: 'Topik dibuat', data: { id: r.rows[0].id } });
  } catch (err) {
    return serverError(res, err);
  }
};

// GET /api/v1/forum/:id
const getTopic = async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res);
  try {
    const t = await pool.query(
      `SELECT t.id, t.title, t.body, t.created_at, u.name AS author, (t.user_id = $2) AS mine
       FROM forum_topics t JOIN users u ON u.id = t.user_id WHERE t.id = $1`,
      [req.params.id, req.user.id]
    );
    if (t.rows.length === 0) return notFound(res);
    const replies = await pool.query(
      `SELECT r.id, r.body, r.created_at, u.name AS author, (r.user_id = $2) AS mine
       FROM forum_replies r JOIN users u ON u.id = r.user_id
       WHERE r.topic_id = $1 ORDER BY r.created_at LIMIT 200`,
      [req.params.id, req.user.id]
    );
    return res.status(200).json({ message: 'Topik', data: { ...t.rows[0], replies: replies.rows } });
  } catch (err) {
    return serverError(res, err);
  }
};

const addReply = async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res);
  const { errors, data } = validateReply(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    const exists = await pool.query('SELECT 1 FROM forum_topics WHERE id = $1', [req.params.id]);
    if (exists.rows.length === 0) return notFound(res);
    const r = await pool.query(
      'INSERT INTO forum_replies (topic_id, user_id, body) VALUES ($1,$2,$3) RETURNING id',
      [req.params.id, req.user.id, data.body]
    );
    return res.status(201).json({ message: 'Balasan dikirim', data: { id: r.rows[0].id } });
  } catch (err) {
    return serverError(res, err);
  }
};

const removeTopic = async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res);
  try {
    const r = await pool.query('DELETE FROM forum_topics WHERE id = $1 AND user_id = $2 RETURNING id', [
      req.params.id, req.user.id,
    ]);
    if (r.rows.length === 0) return notFound(res);
    return res.status(200).json({ message: 'Topik dihapus' });
  } catch (err) {
    return serverError(res, err);
  }
};

const removeReply = async (req, res) => {
  if (!isUuid(req.params.id) || !isUuid(req.params.replyId)) return notFound(res);
  try {
    const r = await pool.query(
      'DELETE FROM forum_replies WHERE id = $1 AND topic_id = $2 AND user_id = $3 RETURNING id',
      [req.params.replyId, req.params.id, req.user.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ message: 'Balasan tidak ditemukan' });
    return res.status(200).json({ message: 'Balasan dihapus' });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { listTopics, createTopic, getTopic, addReply, removeTopic, removeReply };