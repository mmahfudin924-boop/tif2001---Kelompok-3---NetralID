const sendMail = async ({ to, subject, text }) => {
  // Tanpa kunci (lokal/tes) email tidak dikirim, hanya dicatat
  if (!process.env.MAIL_API_KEY) {
    console.log(`[mail dinonaktifkan] ke=${to} subjek=${subject}`);
    return;
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.MAIL_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: process.env.MAIL_FROM, name: 'HitungIn' },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
  });
  if (!res.ok) throw new Error('Gagal mengirim email');
};

module.exports = { sendMail };