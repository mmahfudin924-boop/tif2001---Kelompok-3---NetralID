const toNumber = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '') return Number(v);
  return NaN;
};

const hasControlChar = (s) => [...s].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);

const { isUuid } = require('./ingredientValidation');

const validateProductInput = (body) => {
  const errors = {};
  const src = body || {};

  const name = typeof src.name === 'string' ? src.name.trim() : '';
  if (!name) errors.name = 'Nama produk wajib diisi';
  else if (name.length > 100) errors.name = 'Nama produk maksimal 100 karakter';
  else if (hasControlChar(name)) errors.name = 'Nama produk mengandung karakter tidak valid';

  const num = (key, label, min, max) => {
    const raw = src[key] === undefined || src[key] === '' ? 0 : toNumber(src[key]);
    if (!Number.isFinite(raw) || raw < min || raw > max) {
      errors[key] = `${label} harus antara ${min} dan ${max}`;
      return 0;
    }
    return raw;
  };
  const gas_cost = num('gas_cost', 'Biaya gas dan listrik', 0, 1e9);
  const labor_cost = num('labor_cost', 'Biaya tenaga kerja', 0, 1e9);
  const waste_percent = num('waste_percent', 'Susut', 0, 30);
  const margin_percent = num('margin_percent', 'Margin', 0, 80);

  const items = [];
  if (!Array.isArray(src.ingredients) || src.ingredients.length === 0) {
    errors.ingredients = 'Minimal satu bahan';
  } else if (src.ingredients.length > 50) {
    errors.ingredients = 'Maksimal 50 bahan';
  } else {
    const seen = new Set();
    src.ingredients.forEach((row, i) => {
      const id = row && row.ingredient_id;
      const qty = toNumber(row && row.qty);
      if (!isUuid(id)) errors[`ingredients.${i}`] = 'Bahan tidak valid';
      else if (!Number.isFinite(qty) || qty <= 0 || qty >= 1e9) errors[`ingredients.${i}`] = 'Takaran harus lebih dari 0';
      else if (seen.has(id)) errors[`ingredients.${i}`] = 'Bahan duplikat';
      else {
        seen.add(id);
        items.push({ ingredient_id: id, qty });
      }
    });
  }

  return { errors, data: { name, gas_cost, labor_cost, waste_percent, margin_percent, ingredients: items } };
};

module.exports = { validateProductInput };