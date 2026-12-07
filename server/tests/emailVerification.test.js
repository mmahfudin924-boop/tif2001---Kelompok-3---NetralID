const request = require('supertest')
process.env.JWT_SECRET = 'secret-khusus-test'
jest.mock('../src/services/storage', () => ({ uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn() }))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
jest.mock('../src/services/mailer', () => ({ sendMail: jest.fn().mockResolvedValue() }))
const pool = require('../src/config/db')
const { sendMail } = require('../src/services/mailer')
const { hashPassword } = require('../src/utils/auth')
const app = require('../src/app')

beforeEach(() => { pool.query.mockReset(); sendMail.mockClear(); jest.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => jest.restoreAllMocks())

const base = '/api/v1/auth'

test.each([['abc'], ['12345'], ['1234567'], [123456], [null]])('kode %p -> 400 tanpa query', async (code) => {
  const res = await request(app).post(`${base}/verify-email`).send({ email: 'a@b.co', code })
  expect(res.status).toBe(400)
  expect(pool.query).not.toHaveBeenCalled()
})

test('akun tidak ada -> pesan sama dengan kode salah', async () => {
  pool.query.mockResolvedValueOnce({ rows: [] })
  const res = await request(app).post(`${base}/verify-email`).send({ email: 'a@b.co', code: '123456' })
  expect(res.status).toBe(400)
  expect(res.body.message).toMatch(/salah atau sudah kedaluwarsa/i)
})

test('kode benar -> 200 dan email ditandai terverifikasi', async () => {
  const hash = await hashPassword('123456')
  pool.query
    .mockResolvedValueOnce({ rows: [{ id: 'u1', email_verified: false }] })
    .mockResolvedValueOnce({ rows: [{ code_hash: hash, expires_at: new Date(Date.now() + 60000), attempts: 0 }] })
    .mockResolvedValue({ rows: [] })
  const res = await request(app).post(`${base}/verify-email`).send({ email: 'a@b.co', code: '123456' })
  expect(res.status).toBe(200)
  expect(pool.query.mock.calls.some(([sql]) => /SET email_verified = true/i.test(sql))).toBe(true)
})

test('kode salah menambah percobaan', async () => {
  const hash = await hashPassword('123456')
  pool.query
    .mockResolvedValueOnce({ rows: [{ id: 'u1', email_verified: false }] })
    .mockResolvedValueOnce({ rows: [{ code_hash: hash, expires_at: new Date(Date.now() + 60000), attempts: 0 }] })
    .mockResolvedValue({ rows: [] })
  const res = await request(app).post(`${base}/verify-email`).send({ email: 'a@b.co', code: '000000' })
  expect(res.status).toBe(400)
  expect(pool.query.mock.calls.some(([sql]) => /attempts = attempts \+ 1/i.test(sql))).toBe(true)
})

test('kode kedaluwarsa atau percobaan habis -> 400', async () => {
  const hash = await hashPassword('123456')
  for (const row of [
    { code_hash: hash, expires_at: new Date(Date.now() - 1000), attempts: 0 },
    { code_hash: hash, expires_at: new Date(Date.now() + 60000), attempts: 5 },
  ]) {
    pool.query.mockReset()
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'u1', email_verified: false }] }).mockResolvedValueOnce({ rows: [row] })
    const res = await request(app).post(`${base}/verify-email`).send({ email: 'a@b.co', code: '123456' })
    expect(res.status).toBe(400)
  }
})

test('kirim ulang: respons sama untuk email tidak terdaftar, tanpa kirim email', async () => {
  pool.query.mockResolvedValueOnce({ rows: [] })
  const res = await request(app).post(`${base}/resend-code`).send({ email: 'x@y.co' })
  expect(res.status).toBe(200)
  expect(sendMail).not.toHaveBeenCalled()
})

test('kirim ulang dibatasi jeda 60 detik', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [{ id: 'u1', email: 'a@b.co', email_verified: false }] })
    .mockResolvedValueOnce({ rows: [{ last_sent_at: new Date() }] })
  const res = await request(app).post(`${base}/resend-code`).send({ email: 'a@b.co' })
  expect(res.status).toBe(200)
  expect(sendMail).not.toHaveBeenCalled()
})
test('login ditolak 403 EMAIL_NOT_VERIFIED bila email belum diverifikasi', async () => {
  const prevSecret = process.env.TURNSTILE_SECRET
  delete process.env.TURNSTILE_SECRET
  try {
    const passwordHash = await hashPassword('rahasia123')
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'u1', email: 'a@b.co', password: passwordHash, is_active: true, email_verified: false }],
    })

    const res = await request(app).post(`${base}/login`).send({ email: 'a@b.co', password: 'rahasia123' })
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED')
  } finally {
    if (prevSecret !== undefined) process.env.TURNSTILE_SECRET = prevSecret
  }
})