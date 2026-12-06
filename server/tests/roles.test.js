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
const auth = { Authorization: `Bearer ${jwt.sign({ id: USER, role: 'super_admin' }, process.env.JWT_SECRET)}` }

test('akun dinonaktifkan -> 403', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ role: 'user', is_active: false }] })
  const res = await request(app).get('/api/v1/settings').set(auth)
  expect(res.status).toBe(403)
})

test('pengguna tidak ada di database -> 401', async () => {
  pool.query.mockResolvedValueOnce({ rows: [] })
  expect((await request(app).get('/api/v1/settings').set(auth)).status).toBe(401)
})

test.skip('peran di token diabaikan, peran dari database dipakai', async () => {
  // aktifkan (hapus .skip) setelah route /api/v1/admin ada (tahap 3)
  pool.query.mockResolvedValueOnce({ rows: [{ role: 'user', is_active: true }] })
  expect((await request(app).get('/api/v1/admin/reports').set(auth)).status).toBe(403)
})

const requireRole = require('../src/middlewares/requireRole')
test('requireRole: user ditolak 403, admin lolos', () => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
  const next = jest.fn()
  requireRole('admin', 'super_admin')({ user: { role: 'user' } }, res, next)
  expect(res.status).toHaveBeenCalledWith(403)
  expect(next).not.toHaveBeenCalled()

  requireRole('admin', 'super_admin')({ user: { role: 'admin' } }, res, next)
  expect(next).toHaveBeenCalledTimes(1)
})

test('error database di verifyToken -> 500 tanpa detail', async () => {
  pool.query.mockRejectedValueOnce(new Error('host-rahasia'))
  const res = await request(app).get('/api/v1/settings').set(auth)
  expect(res.status).toBe(500)
  expect(JSON.stringify(res.body)).not.toContain('host-rahasia')
})