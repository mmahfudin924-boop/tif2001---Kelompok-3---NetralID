const pool = require('../config/db');
const { pricePerBase } = require('../utils/units');
const { isUuid } = require('../utils/ingredientValidation');
const { validateProductInput } = require('../utils/productValidation');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};

const computeHpp = (p, lines) => {
  const ingredientsTotal = lines.reduce((s, l) => s + Number(l.qty) * l.price_per_base, 0);
  const base = ingredientsTotal + Number(p.gas_cost) + Number(p.labor_cost);
  return Math.round(base * (1 + Number(p.waste_percent) / 100));
};

// Ambil bahan milik user beserta harga per satuan dasar
const loadLines = async (db, userId, productId) => {
  const r = await db.query(
    `SELECT pi.ingredient_id, pi.qty, i.name, i.purchase_unit, i.purchase_qty, i.purchase_price
     FROM product_ingredients pi
     JOIN ingredients i ON i.id = pi.ingredient_id
     WHERE pi.product_id = $1 AND i.user_id = $2
     ORDER BY i.name`,
    [productId, userId]
  );
  return r.rows.map((row) => ({
    ingredient_id: row.ingredient_id,
    name: row.name,
    purchase_unit: row.purchase_unit,
    qty: Number(row.qty),
    price_per_base: pricePerBase(Number(row.purchase_price), Number(row.purchase_qty), row.purchase_unit),
  }));
};

const toProduct = (p, lines) => ({
  id: p.id,
  name: p.name,
  gas_cost: Number(p.gas_cost),
  labor_cost: Number(p.labor_cost),
  waste_percent: Number(p.waste_percent),
  margin_percent: Number(p.margin_percent),
  hpp: computeHpp(p, lines),
  ingredients: lines,
});

// GET /api/v1/products
const list = async (req, res) => {
  try {
    const rows = await pool.query(
      'SELECT * FROM products WHERE user_id = $1 ORDER BY lower(name) LIMIT 100',
      [req.user.id]
    );
    const data = [];
    for (const p of rows.rows) {
      data.push(toProduct(p, await loadLines(pool, req.user.id, p.id)));
    }
    return res.status(200).json({ message: 'Daftar produk', data });
  } catch (err) {
    return serverError(res, err);
  }
};

// Pastikan semua bahan milik user ini (cegah memakai bahan orang lain)
const ownsAll = async (client, userId, items) => {
  const ids = items.map((i) => i.ingredient_id);
  const r = await client.query(
    'SELECT count(*)::int AS n FROM ingredients WHERE user_id = $1 AND id = ANY($2::uuid[])',
    [userId, ids]
  );
  return r.rows[0].n === ids.length;
};

const save = async (req, res, productId) => {
  const { errors, data } = validateProductInput(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Input tidak valid', errors });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    if (!(await ownsAll(client, req.user.id, data.ingredients))) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Input tidak valid', errors: { ingredients: 'Ada bahan yang tidak ditemukan' } });
    }

    let product;
    if (productId) {
      const upd = await client.query(
        `UPDATE products SET name=$1, gas_cost=$2, labor_cost=$3, waste_percent=$4, margin_percent=$5, updated_at=now()
         WHERE id=$6 AND user_id=$7 RETURNING *`,
        [data.name, data.gas_cost, data.labor_cost, data.waste_percent, data.margin_percent, productId, req.user.id]
      );
      if (upd.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Produk tidak ditemukan' });
      }
      product = upd.rows[0];
      await client.query('DELETE FROM product_ingredients WHERE product_id = $1', [productId]);
    } else {
      const ins = await client.query(
        `INSERT INTO products (user_id, name, gas_cost, labor_cost, waste_percent, margin_percent)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [req.user.id, data.name, data.gas_cost, data.labor_cost, data.waste_percent, data.margin_percent]
      );
      product = ins.rows[0];
    }

    for (const item of data.ingredients) {
      await client.query(
        'INSERT INTO product_ingredients (product_id, ingredient_id, qty) VALUES ($1,$2,$3)',
        [product.id, item.ingredient_id, item.qty]
      );
    }
    await client.query('COMMIT');

    const lines = await loadLines(pool, req.user.id, product.id);
    return res.status(productId ? 200 : 201).json({
      message: productId ? 'Produk diperbarui' : 'Produk dibuat',
      data: toProduct(product, lines),
    });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    return serverError(res, err);
  } finally {
    if (client) client.release();
  }
};

const create = (req, res) => save(req, res, null);

const update = (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ message: 'Produk tidak ditemukan' });
  return save(req, res, req.params.id);
};

// DELETE /api/v1/products/:id
const remove = async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ message: 'Produk tidak ditemukan' });
  try {
    const r = await pool.query('DELETE FROM products WHERE id = $1 AND user_id = $2 RETURNING id', [
      req.params.id,
      req.user.id,
    ]);
    if (r.rows.length === 0) return res.status(404).json({ message: 'Produk tidak ditemukan' });
    return res.status(200).json({ message: 'Produk dihapus' });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { list, create, update, remove };