const pool = require('../config/db');
const { isUuid } = require('../utils/ingredientValidation');
const { isMonth, validateCashInput } = require('../utils/cashValidation');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};

const currentMonth = () => new Date().toISOString().slice(0, 7);

const RANGE = `entry_date >= $2::date AND entry_date < ($2::date + interval '1 month')`;

// GET /api/v1/cash?month=2026-12
const list = async (req, res) => {
  const month = req.query.month === undefined ? currentMonth() : req.query.month;
  if (!isMonth(month)) return res.status(400).json({ message: 'Format bulan harus YYYY-MM' });
  const params = [req.user.id, `${month}-01`];

  try {
    const entries = await pool.query(
      `SELECT id, to_char(entry_date, 'YYYY-MM-DD') AS entry_date, type, category,
              amount::float AS amount, note
       FROM cash_entries WHERE user_id = $1 AND ${RANGE}
       ORDER BY entry_date DESC, created_at DESC LIMIT 500`,
      params
    );
    const totals = await pool.query(
      `SELECT COALESCE(sum(amount) FILTER (WHERE type = 'masuk'), 0)::float AS total_in,
              COALESCE(sum(amount) FILTER (WHERE type = 'keluar'), 0)::float AS total_out
       FROM cash_entries WHERE user_id = $1 AND ${RANGE}`,
      params
    );
    const daily = await pool.query(
      `SELECT to_char(entry_date, 'YYYY-MM-DD') AS date,
              COALESCE(sum(amount) FILTER (WHERE type = 'masuk'), 0)::float AS total_in,
              COALESCE(sum(amount) FILTER (WHERE type = 'keluar'), 0)::float AS total_out
       FROM cash_entries WHERE user_id = $1 AND ${RANGE}
       GROUP BY entry_date ORDER BY entry_date`,
      params
    );
    const byCategory = await pool.query(
      `SELECT category, sum(amount)::float AS total
       FROM cash_entries WHERE user_id = $1 AND type = 'keluar' AND ${RANGE}
       GROUP BY category ORDER BY total DESC`,
      params
    );

    const { total_in: totalIn, total_out: totalOut } = totals.rows[0];
    return res.status(200).json({
      message: 'Buku kas',
      data: {
        month,
        summary: { totalIn, totalOut, balance: totalIn - totalOut },
        daily: daily.rows.map((r) => ({ date: r.date, in: r.total_in, out: r.total_out })),
        byCategory: byCategory.rows,
        entries: entries.rows,
      },
    });
  } catch (err) {
    return serverError(res, err);
  }
};

const create = async (req, res) => {
  const { errors, data } = validateCashInput(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    const r = await pool.query(
      `INSERT INTO cash_entries (user_id, entry_date, type, category, amount, note)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [req.user.id, data.entry_date, data.type, data.category, data.amount, data.note]
    );
    return res.status(201).json({ message: 'Transaksi dicatat', data: { id: r.rows[0].id } });
  } catch (err) {
    return serverError(res, err);
  }
};

const update = async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
  const { errors, data } = validateCashInput(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    const r = await pool.query(
      `UPDATE cash_entries SET entry_date=$1, type=$2, category=$3, amount=$4, note=$5
       WHERE id=$6 AND user_id=$7 RETURNING id`,
      [data.entry_date, data.type, data.category, data.amount, data.note, req.params.id, req.user.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    return res.status(200).json({ message: 'Transaksi diperbarui', data: { id: r.rows[0].id } });
  } catch (err) {
    return serverError(res, err);
  }
};

const remove = async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
  try {
    const r = await pool.query('DELETE FROM cash_entries WHERE id=$1 AND user_id=$2 RETURNING id', [
      req.params.id,
      req.user.id,
    ]);
    if (r.rows.length === 0) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    return res.status(200).json({ message: 'Transaksi dihapus' });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { list, create, update, remove };