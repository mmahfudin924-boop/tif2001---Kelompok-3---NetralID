const hasControlChar = (s) => [...s].some((c) => {
  const code = c.charCodeAt(0);
  return (code < 32 && code !== 10 && code !== 13) || code === 127; // izinkan baris baru
});

const field = (errors, key, label, value, min, max) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min) errors[key] = `${label} wajib diisi`;
  else if (v.length > max) errors[key] = `${label} maksimal ${max} karakter`;
  else if (hasControlChar(v)) errors[key] = `${label} mengandung karakter tidak valid`;
  return v;
};

const validateTopic = (body) => {
  const errors = {};
  const src = body || {};
  const title = field(errors, 'title', 'Judul', src.title, 1, 120);
  const text = field(errors, 'body', 'Isi', src.body, 1, 2000);
  return { errors, data: { title, body: text } };
};

const validateReply = (body) => {
  const errors = {};
  const text = field(errors, 'body', 'Balasan', (body || {}).body, 1, 1000);
  return { errors, data: { body: text } };
};

module.exports = { validateTopic, validateReply };