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
const newUserRow = { id: 'u1', name: 'Udin Uji', email: 'udin@contoh.co' }

// Urutan query pada register: cek email, INSERT, simpan kode verifikasi
const mockRegisterSuccess = () =>
  pool.query
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [newUserRow] })
    .mockResolvedValue({ rows: [] })

beforeEach(() => {
  pool.query.mockReset()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

describe('register', () => {
  test('TC-01 data valid -> 201, email dirapikan, respons tanpa password', async () => {
    mockRegisterSuccess()
    const res = await request(app).post(`${base}/register`).send({ ...valid, email: '  UDIN@Contoh.CO ' })
    expect(res.status).toBe(201)
    expect(pool.query.mock.calls[0][1]).toEqual(['udin@contoh.co'])
    expect(res.body.data).toEqual({ email: 'udin@contoh.co' })
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i)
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
    mockRegisterSuccess()
    const res = await request(app).post(`${base}/register`).send({ ...valid, password: '12345678' })
    expect(res.status).toBe(201)
  })

  test('TC-09 password bukan string -> 400 (bukan 500)', async () => {
    const res = await request(app).post(`${base}/register`).send({ ...valid, password: { a: 1 } })
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  test('TC-10 role dari body diabaikan: tidak masuk parameter INSERT', async () => {
    mockRegisterSuccess()
    const res = await request(app).post(`${base}/register`).send({ ...valid, role: 'super_admin' })
    expect(res.status).toBe(201)
    const insert = pool.query.mock.calls.find(([sql]) => /INSERT INTO users/i.test(sql))
    expect(insert).toBeDefined()
    expect(insert[1]).not.toContain('super_admin')
  })

  test.each([
    ['8 spasi', '        '],
    ['tab dan baris baru', '\t\n\t\n\t\n\t\n'],
  ])('TC-11 password hanya spasi (%s) -> 400 tanpa query', async (_nama, password) => {
    const res = await request(app).post(`${base}/register`).send({ ...valid, password })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/hanya berisi spasi/i)
    expect(pool.query).not.toHaveBeenCalled()
  })

  test('TC-12 password dengan spasi di tengah dan tepi tetap diterima', async () => {
    mockRegisterSuccess()
    const res = await request(app).post(`${base}/register`).send({ ...valid, password: '  rahasia 123  ' })
    expect(res.status).toBe(201)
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

  test('TC-13 email tidak terdaftar -> 401 dengan pesan sama (tidak membocorkan akun)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).post(`${base}/login`).send({ email: 'x@y.co', password: 'rahasia123' })
    expect(res.status).toBe(401)
    expect(res.body.message).toBe('Email atau password salah')
  })

  test('TC-14 akun dinonaktifkan -> 403', async () => {
    pool.query.mockResolvedValueOnce({ rows: [await userRow({ is_active: false })] })
    const res = await request(app).post(`${base}/login`).send({ email: valid.email, password: 'rahasia123' })
    expect(res.status).toBe(403)
  })

  test('TC-15 email belum diverifikasi -> 403 berkode EMAIL_NOT_VERIFIED', async () => {
    pool.query.mockResolvedValueOnce({ rows: [await userRow({ email_verified: false })] })
    const res = await request(app).post(`${base}/login`).send({ email: valid.email, password: 'rahasia123' })
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED')
  })
})