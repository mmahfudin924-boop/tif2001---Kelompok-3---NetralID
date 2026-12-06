const request = require('supertest')

process.env.JWT_SECRET = 'secret-khusus-test'

jest.mock('../src/services/storage', () => ({
  uploadImage: jest.fn().mockResolvedValue('https://example.com/img.png'),
  removeByUrl: jest.fn().mockResolvedValue(),
  pathFromPublicUrl: jest.fn(),
}))

jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
const pool = require('../src/config/db')

// BARU: lewati pengecekan database di verifyToken
jest.mock('../src/middlewares/verifyToken', () => (req, res, next) => {
  req.user = { id: '11111111-1111-4111-8111-111111111111', role: 'user' }
  next()
})

beforeEach(() => {
  pool.query.mockReset()
  pool.connect.mockReset()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  jest.restoreAllMocks()
})

const app = require('../src/app')
const jwt = require('jsonwebtoken')

const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET)
const auth = { Authorization: `Bearer ${token}` }
const url = '/api/v1/dashboard/summary'
const USER = '11111111-1111-4111-8111-111111111111'

describe('GET /api/v1/dashboard/summary', () => {

  test('mengembalikan agregasi dari database', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ total_ingredients: 12, total_value: 350000 }] })
      .mockResolvedValueOnce({ rows: [{ category: 'Bumbu', count: 5 }] })

    const res = await request(app).get(url).set(auth)

    expect(res.status).toBe(200)
    expect(res.body.data.totalIngredients).toBe(12)
    expect(res.body.data.totalValue).toBe(350000)
    expect(res.body.data.byCategory).toEqual([{ category: 'Bumbu', count: 5 }])
  })

  test('query difilter berdasarkan user dari token', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ total_ingredients: 0, total_value: 0 }] })
      .mockResolvedValueOnce({ rows: [] })

    await request(app).get(url).set(auth)

    for (const [sql, params] of pool.query.mock.calls) {
      expect(sql).toMatch(/user_id\s*=\s*\$1/i)
      expect(params[0]).toBe(USER) // id dari token
    }
  })

  test('data kosong tetap 200 dengan angka 0 dan daftar kosong', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ total_ingredients: 0, total_value: 0 }] })
      .mockResolvedValueOnce({ rows: [] })

    const res = await request(app).get(url).set(auth)

    expect(res.status).toBe(200)
    expect(res.body.data.totalIngredients).toBe(0)
    expect(res.body.data.byCategory).toEqual([])
  })

  test('error database -> 500 tanpa membocorkan detail', async () => {
    pool.query.mockRejectedValueOnce(new Error('koneksi ke host-rahasia gagal'))

    const res = await request(app).get(url).set(auth)

    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('host-rahasia')
  })
})