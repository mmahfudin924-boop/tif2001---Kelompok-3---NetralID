const crypto = require('crypto');
const pool = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/auth');
const { sendMail } = require('./mailer');

const TTL_MIN = 15;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;

const newCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

// Membuat kode baru, menyimpan hash-nya, lalu mengirim email
const issueCode = async (user) => {
  const code = newCode();
  const hash = await hashPassword(code);
  await pool.query(
    `INSERT INTO email_verifications (user_id, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, now() + ($3 || ' minutes')::interval, 0, now())
     ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash,
       expires_at = EXCLUDED.expires_at, attempts = 0, last_sent_at = now()`,
    [user.id, hash, String(TTL_MIN)]
  );
  await sendMail({
    to: user.email,
    subject: 'Kode verifikasi HitungIn',
    text: `Kode verifikasi Anda: ${code}\nBerlaku ${TTL_MIN} menit. Abaikan email ini jika Anda tidak mendaftar.`,
  });
};

// true = terverifikasi; false = kode salah/kedaluwarsa/habis percobaan
const checkCode = async (userId, code) => {
  const r = await pool.query(
    'SELECT code_hash, expires_at, attempts FROM email_verifications WHERE user_id = $1',
    [userId]
  );
  const row = r.rows[0];
  if (!row || new Date(row.expires_at) < new Date() || row.attempts >= MAX_ATTEMPTS) return false;

  const ok = await comparePassword(code, row.code_hash);
  if (!ok) {
    await pool.query('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = $1', [userId]);
    return false;
  }
  await pool.query('UPDATE users SET email_verified = true WHERE id = $1', [userId]);
  await pool.query('DELETE FROM email_verifications WHERE user_id = $1', [userId]);
  return true;
};

module.exports = { issueCode, checkCode, RESEND_SECONDS };