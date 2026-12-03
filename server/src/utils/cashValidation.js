const CATEGORIES = {
  masuk: ['Penjualan', 'Modal', 'Pemasukan lain'],
  keluar: ['Bahan baku', 'Operasional', 'Gaji', 'Peralatan', 'Pengeluaran lain'],
};

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const isMonth = (v) => typeof v === 'string' && MONTH_PATTERN.test(v);

const isIsoDate = (s) =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

const hasControlChar = (s) => [...s].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);

const validateCashInput = (body) => {
  const errors = {};
  const src = body || {};

  const type = typeof src.type === 'string' ? src.type : '';
  if (!Object.prototype.hasOwnProperty.call(CATEGORIES, type)) errors.type = 'Jenis harus masuk atau keluar';

  const category = typeof src.category === 'string' ? src.category : '';
  if (!errors.type && !CATEGORIES[type].includes(category)) errors.category = 'Kategori tidak valid';

  if (!isIsoDate(src.entry_date)) errors.entry_date = 'Tanggal harus berformat YYYY-MM-DD';

  const amount = typeof src.amount === 'number' ? src.amount
    : typeof src.amount === 'string' && src.amount.trim() !== '' ? Number(src.amount) : NaN;
  if (!Number.isFinite(amount) || amount <= 0) errors.amount = 'Jumlah harus lebih dari 0';
  else if (amount >= 1e12) errors.amount = 'Jumlah terlalu besar';

  const note = typeof src.note === 'string' ? src.note.trim() : '';
  if (src.note !== undefined && src.note !== null && typeof src.note !== 'string') errors.note = 'Catatan tidak valid';
  else if (note.length > 200) errors.note = 'Catatan maksimal 200 karakter';
  else if (hasControlChar(note)) errors.note = 'Catatan mengandung karakter tidak valid';

  return {
    errors,
    data: { type, category, entry_date: src.entry_date, amount, note: note || null },
  };
};

module.exports = { CATEGORIES, isMonth, validateCashInput };