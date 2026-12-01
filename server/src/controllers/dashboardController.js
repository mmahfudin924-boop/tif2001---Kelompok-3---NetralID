const pool = require('../config/db');

// GET /api/v1/dashboard/summary
const summary = async (req, res) => {
  try {
    const totals = await pool.query(
  `   SELECT count(*)::int AS total_ingredients,
          COALESCE(sum(purchase_price), 0)::float AS total_value
      FROM ingredients
      WHERE user_id = $1`,
      [req.user.id]
    );
    const byCategory = await pool.query(
      `SELECT c.name AS category, count(*)::int AS count
       FROM ingredients i
       JOIN categories c ON c.id = i.category_id
       WHERE i.user_id = $1
       GROUP BY c.name
       ORDER BY count DESC`,
      [req.user.id]
    );
    return res.status(200).json({
      message: 'Ringkasan dasbor',
      data: {
        totalIngredients: totals.rows[0].total_ingredients,
        totalValue: totals.rows[0].total_value,
        byCategory: byCategory.rows,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { summary };