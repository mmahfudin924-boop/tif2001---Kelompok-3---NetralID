const request = require('supertest')

process.env.JWT_SECRET = 'secret-khusus-test'

jest.mock('../src/services/storage', () => ({
  uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn(),
}))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
const pool = require('../src/config/db')
const app = require('../src/app')

const OLD_SECRET = process.env.TURNSTILE_SECRET
const OLD_FETCH = global.fetch

beforeEach(() => {
  pool.query.mockReset()
  process.env.TURNSTILE_SECRET = 'rahasia-uji'
})
afterEach(() => {
  if (OLD_SECRET === undefined) delete process.env.TURNSTILE_SECRET
  else process.env.TURNSTILE_SECRET = OLD_SECRET
  global.fetch = OLD_FETCH
})

const body = { email: 'a@b.co', password: 'rahasia123' }

describe('captcha pada login', () => {
  test('tanpa token -> 400 dan tidak menyentuh database', async () => {
    global.fetch = jest.fn()
    const res = await request(app).post('/api/v1/auth/login').send(body)
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('token ditolak Cloudflare -> 400 tanpa query', async () => {
    global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ success: false }) })
    const res = await request(app).post('/api/v1/auth/login').send({ ...body, captchaToken: 'palsu' })
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  test('Cloudflare tidak terjangkau -> 400 (gagal tertutup)', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('jaringan'))
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const res = await request(app).post('/api/v1/auth/login').send({ ...body, captchaToken: 'x' })
    expect(res.status).toBe(400)
  })

  test('token valid -> lanjut ke pengecekan akun (401 bila akun tidak ada)', async () => {
    global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ success: true }) })
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).post('/api/v1/auth/login').send({ ...body, captchaToken: 'valid' })
    expect(res.status).toBe(401)
    expect(pool.query).toHaveBeenCalledTimes(1)
  })
})

describe('captcha pada register', () => {
  test('tanpa token -> 400 tanpa query', async () => {
    global.fetch = jest.fn()
    const res = await request(app).post('/api/v1/auth/register')
      .send({ name: 'Udin', ...body })
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })
})

test('tanpa TURNSTILE_SECRET, captcha dilewati (lokal/tes)', async () => {
  delete process.env.TURNSTILE_SECRET
  pool.query.mockResolvedValueOnce({ rows: [] })
  const res = await request(app).post('/api/v1/auth/login').send(body)
  expect(res.status).toBe(401) // sampai ke pengecekan akun
})