const hasControlChar = (s) => [...s].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateProfile = (body) => {
  const errors = {};
  const src = body || {};
  const name = typeof src.name === 'string' ? src.name.trim() : '';
  if (!name) errors.name = 'Nama wajib diisi';
  else if (name.length > 60) errors.name = 'Nama maksimal 60 karakter';
  else if (hasControlChar(name)) errors.name = 'Nama mengandung karakter tidak valid';

  const email = typeof src.email === 'string' ? src.email.trim().toLowerCase() : '';
  if (!email) errors.email = 'Email wajib diisi';
  else if (email.length > 100 || !EMAIL.test(email)) errors.email = 'Format email tidak valid';

  const current = typeof src.current_password === 'string' ? src.current_password : '';
  return { errors, data: { name, email, current_password: current } };
};

const validatePassword = (body) => {
  const errors = {};
  const src = body || {};
  const current = typeof src.current_password === 'string' ? src.current_password : '';
  const next = typeof src.new_password === 'string' ? src.new_password : '';
  if (!current) errors.current_password = 'Password saat ini wajib diisi';
  if (next.length < 8) errors.new_password = 'Password baru minimal 8 karakter';
  else if (next.length > 72) errors.new_password = 'Password baru maksimal 72 karakter';
  else if (next === current) errors.new_password = 'Password baru harus berbeda';
  return { errors, data: { current_password: current, new_password: next } };
};

module.exports = { validateProfile, validatePassword };