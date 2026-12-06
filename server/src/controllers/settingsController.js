const pool = require('../config/db');
const { validateSettings } = require('../utils/settingsValidation');

const DEFAULTS = {
  business_name: '', culinary_category: '', whatsapp: '', address: '',
  default_gas: 0, default_labor: 0, default_waste: 5, default_margin: 30,
  fee_shopee: 25, fee_gofood: 20,
};

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
};

const get = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT business_name, culinary_category, whatsapp, address,
              default_gas::float, default_labor::float, default_waste::float, default_margin::float,
              fee_shopee::float, fee_gofood::float
       FROM business_settings WHERE user_id = $1`,
      [req.user.id]
    );
    const row = r.rows[0] || {};
    const data = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) if (row[k] !== null && row[k] !== undefined) data[k] = row[k];
    return res.status(200).json({ message: 'Pengaturan', data });
  } catch (err) {
    return serverError(res, err);
  }
};

const save = async (req, res) => {
  const { errors, data } = validateSettings(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ message: 'Input tidak valid', errors });
  try {
    await pool.query(
      `INSERT INTO business_settings (user_id, business_name, culinary_category, whatsapp, address,
         default_gas, default_labor, default_waste, default_margin, fee_shopee, fee_gofood, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now())
       ON CONFLICT (user_id) DO UPDATE SET
         business_name=EXCLUDED.business_name, culinary_category=EXCLUDED.culinary_category,
         whatsapp=EXCLUDED.whatsapp, address=EXCLUDED.address,
         default_gas=EXCLUDED.default_gas, default_labor=EXCLUDED.default_labor,
         default_waste=EXCLUDED.default_waste, default_margin=EXCLUDED.default_margin,
         fee_shopee=EXCLUDED.fee_shopee, fee_gofood=EXCLUDED.fee_gofood, updated_at=now()`,
      [req.user.id, data.business_name, data.culinary_category, data.whatsapp, data.address,
       data.default_gas, data.default_labor, data.default_waste, data.default_margin,
       data.fee_shopee, data.fee_gofood]
    );
    return res.status(200).json({ message: 'Pengaturan disimpan', data });
  } catch (err) {
    return serverError(res, err);
  }
};

module.exports = { get, save };