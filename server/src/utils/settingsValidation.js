const hasControlChar = (s) => [...s].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);

const text = (errors, key, label, value, max) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') { errors[key] = `${label} tidak valid`; return ''; }
  const v = value.trim();
  if (v.length > max) errors[key] = `${label} maksimal ${max} karakter`;
  else if (hasControlChar(v)) errors[key] = `${label} mengandung karakter tidak valid`;
  return v;
};

const num = (errors, key, label, value, min, max) => {
  const n = typeof value === 'number' ? value
    : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) { errors[key] = `${label} harus antara ${min} dan ${max}`; return 0; }
  return n;
};

const validateSettings = (body) => {
  const errors = {};
  const s = body || {};
  const business_name = text(errors, 'business_name', 'Nama usaha', s.business_name, 100);
  const culinary_category = text(errors, 'culinary_category', 'Kategori', s.culinary_category, 60);
  const address = text(errors, 'address', 'Alamat', s.address, 300);
  const whatsapp = text(errors, 'whatsapp', 'Nomor WhatsApp', s.whatsapp, 20);
  if (whatsapp && !/^[0-9]{8,15}$/.test(whatsapp)) errors.whatsapp = 'Nomor WhatsApp harus 8-15 digit angka';

  return {
    errors,
    data: {
      business_name, culinary_category, whatsapp, address,
      default_gas: num(errors, 'default_gas', 'Gas dan listrik', s.default_gas, 0, 1e9),
      default_labor: num(errors, 'default_labor', 'Tenaga kerja', s.default_labor, 0, 1e9),
      default_waste: num(errors, 'default_waste', 'Susut', s.default_waste, 0, 30),
      default_margin: num(errors, 'default_margin', 'Margin', s.default_margin, 0, 80),
      fee_shopee: num(errors, 'fee_shopee', 'Komisi ShopeeFood', s.fee_shopee, 0, 50),
      fee_gofood: num(errors, 'fee_gofood', 'Komisi GoFood', s.fee_gofood, 0, 50),
    },
  };
};

module.exports = { validateSettings };