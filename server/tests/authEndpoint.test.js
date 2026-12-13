const request = require('supertest')

process.env.JWT_SECRET = 'secret-khusus-test'
delete process.env.TURNSTILE_SECRET

jest.mock('../src/services/storage', () => ({
  uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn(),
}))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
jest.mock('../src/services/mailer', () => ({ sendMail: jest.fn().mockResolvedValue() }))

const pool = require('../src/config/db')
const { hashPassword, verifyToken } = require('../src/utils/auth')
const app = require('../src/app')

const base = '/api/v1/auth'
const valid = { name: 'Udin Uji', email: 'udin@contoh.co', password: 'rahasia123' }

beforeEach(() => {
  pool.query.mockReset()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

describe('register', () => {
  test('TC-01 data valid -> 201 dan email dirapikan', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })                                   // cek email
      .mockResolvedValueOnce({ rows: [{ id: 'u1', name: 'Udin Uji', email: 'udin@contoh.co' }] }) // INSERT
      .mockResolvedValue({ rows: [] })                                       // simpan kode verifikasi
    const res = await request(app).post(`${base}/register`).send({ ...valid, email: '  UDIN@Contoh.CO ' })
    expect(res.status).toBe(201)
    expect(pool.query.mock.calls[0][1]).toEqual(['udin@contoh.co'])
  })

  test('TC-02 email sudah terdaftar -> 409 dan tidak ada INSERT', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'ada' }] })
    const res = await request(app).post(`${base}/register`).send(valid)
    expect(res.status).toBe(409)
    expect(pool.query.mock.calls.some(([sql]) => /INSERT INTO users/i.test(sql))).toBe(false)
  })

  test('TC-03 password 7 karakter -> 400 tanpa query', async () => {
    const res = await request(app).post(`${base}/register`).send({ ...valid, password: '1234567' })
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  test('TC-04 password tepat 8 karakter -> diterima', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 'u1', name: 'Udin Uji', email: 'udin@contoh.co' }] })
      .mockResolvedValue({ rows: [] })
    const res = await request(app).post(`${base}/register`).send({ ...valid, password: '12345678' })
    expect(res.status).toBe(201)
  })

  test('password bukan string -> 400 (bukan 500)', async () => {
    const res = await request(app).post(`${base}/register`).send({ ...valid, password: { a: 1 } })
    expect(res.status).toBe(400)
  })

  test('role dari body diabaikan: tidak ada di SQL maupun parameter', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 'u1', name: 'Udin Uji', email: 'udin@contoh.co' }] })
      .mockResolvedValue({ rows: [] })
    await request(app).post(`${base}/register`).send({ ...valid, role: 'super_admin' })
    const insert = pool.query.mock.calls.find(([sql]) => /INSERT INTO users/i.test(sql))
    expect(insert[1]).not.toContain('super_admin')
  })
})

describe('login', () => {
  const userRow = async (over = {}) => ({
    id: 'u1', name: 'Udin Uji', email: 'udin@contoh.co', role: 'user',
    password: await hashPassword('rahasia123'), is_active: true, email_verified: true, ...over,
  })

  test('TC-05 kredensial benar -> 200 dengan token berisi id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [await userRow()] })
    const res = await request(app).post(`${base}/login`).send({ email: valid.email, password: 'rahasia123' })
    expect(res.status).toBe(200)
    expect(verifyToken(res.body.token).id).toBe('u1')
    expect(JSON.stringify(res.body)).not.toMatch(/password/i)
  })

  test('TC-06 password salah -> 401', async () => {
    pool.query.mockResolvedValueOnce({ rows: [await userRow()] })
    const res = await request(app).post(`${base}/login`).send({ email: valid.email, password: 'salahsalah' })
    expect(res.status).toBe(401)
  })

  test('email tidak terdaftar -> 401 dengan pesan sama (tidak membocorkan akun)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).post(`${base}/login`).send({ email: 'x@y.co', password: 'rahasia123' })
    expect(res.status).toBe(401)
    expect(res.body.message).toBe('Email atau password salah')
  })

  test('akun dinonaktifkan -> 403', async () => {
    pool.query.mockResolvedValueOnce({ rows: [await userRow({ is_active: false })] })
    const res = await request(app).post(`${base}/login`).send({ email: valid.email, password: 'rahasia123' })
    expect(res.status).toBe(403)
  })

  test('email belum diverifikasi -> 403 berkode EMAIL_NOT_VERIFIED', async () => {
    pool.query.mockResolvedValueOnce({ rows: [await userRow({ email_verified: false })] })
    const res = await request(app).post(`${base}/login`).send({ email: valid.email, password: 'rahasia123' })
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED')
  })
})