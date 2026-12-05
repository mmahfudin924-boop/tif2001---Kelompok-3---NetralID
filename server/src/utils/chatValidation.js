// Baris baru diizinkan, karakter kontrol lain ditolak
const hasBadControl = (s) =>
  [...s].some((c) => {
    const n = c.charCodeAt(0);
    return (n < 32 && n !== 10 && n !== 13) || n === 127;
  });

const validateChat = (body) => {
  const errors = {};
  const raw = (body || {}).body;
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) errors.body = 'Pesan wajib diisi';
  else if (text.length > 500) errors.body = 'Pesan maksimal 500 karakter';
  else if (hasBadControl(text)) errors.body = 'Pesan mengandung karakter tidak valid';
  return { errors, data: { body: text } };
};

const validateReason = (body) => {
  const raw = (body || {}).reason;
  if (raw === undefined || raw === null || raw === '') return { errors: {}, data: { reason: null } };
  if (typeof raw !== 'string' || raw.trim().length > 200 || hasBadControl(raw)) {
    return { errors: { reason: 'Alasan tidak valid (maksimal 200 karakter)' }, data: { reason: null } };
  }
  return { errors: {}, data: { reason: raw.trim() } };
};

module.exports = { validateChat, validateReason };