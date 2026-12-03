const request = require('supertest')
process.env.JWT_SECRET = 'secret-khusus-test'
jest.mock('../src/services/storage', () => ({ uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn() }))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
const pool = require('../src/config/db')
beforeEach(() => { pool.query.mockReset(); jest.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => jest.restoreAllMocks())
const app = require('../src/app')
const jwt = require('jsonwebtoken')

const USER = '11111111-1111-4111-8111-111111111111'
const auth = { Authorization: `Bearer ${jwt.sign({ id: USER }, process.env.JWT_SECRET)}` }
const base = '/api/v1/account'

test.each([['get', base], ['put', base], ['put', `${base}/password`], ['post', `${base}/avatar`], ['delete', `${base}/avatar`]])(
  '%s %s tanpa token -> 401', async (m, u) => { expect((await request(app)[m](u)).status).toBe(401) })

test.each([
  ['nama kosong', { name: '', email: 'a@b.co' }],
  ['email salah', { name: 'Udin', email: 'bukan-email' }],
  ['nama objek', { name: { a: 1 }, email: 'a@b.co' }],
])('profil %s -> 400 tanpa database', async (_n, body) => {
  expect((await request(app).put(base).set(auth).send(body)).status).toBe(400)
  expect(pool.query).not.toHaveBeenCalled()
})

test.each([
  ['password baru pendek', { current_password: 'lama1234', new_password: 'abc' }],
  ['password baru sama', { current_password: 'sama12345', new_password: 'sama12345' }],
  ['tanpa password lama', { new_password: 'baru12345' }],
])('ganti password %s -> 400 tanpa database', async (_n, body) => {
  expect((await request(app).put(`${base}/password`).set(auth).send(body)).status).toBe(400)
  expect(pool.query).not.toHaveBeenCalled()
})

test('ganti email tanpa password saat ini -> 400', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ email: 'lama@b.co', password: 'hash' }] })
  const res = await request(app).put(base).set(auth).send({ name: 'Udin', email: 'baru@b.co' })
  expect(res.status).toBe(400)
  expect(res.body.errors.current_password).toBeDefined()
})

test('respons akun tidak memuat password', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: USER, name: 'Udin', email: 'a@b.co', avatar_url: null }] })
  const res = await request(app).get(base).set(auth)
  expect(res.status).toBe(200)
  expect(JSON.stringify(res.body)).not.toContain('password')
})