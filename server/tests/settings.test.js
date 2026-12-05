const request = require('supertest')
process.env.JWT_SECRET = 'secret-khusus-test'
jest.mock('../src/services/storage', () => ({ uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn() }))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
// BARU: lewati pengecekan database di verifyToken
jest.mock('../src/middlewares/verifyToken', () => (req, res, next) => {
  req.user = { id: '11111111-1111-4111-8111-111111111111', role: 'user' }
  next()
})
const pool = require('../src/config/db')
beforeEach(() => { pool.query.mockReset(); jest.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => jest.restoreAllMocks())
const app = require('../src/app')
const jwt = require('jsonwebtoken')

const USER = '11111111-1111-4111-8111-111111111111'
const auth = { Authorization: `Bearer ${jwt.sign({ id: USER }, process.env.JWT_SECRET)}` }
const base = '/api/v1/settings'
const valid = { default_gas: 0, default_labor: 0, default_waste: 5, default_margin: 30, fee_shopee: 25, fee_gofood: 20 }

describe('settings', () => {

  test('get tanpa data tersimpan -> nilai bawaan', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).get(base).set(auth)
    expect(res.status).toBe(200)
    expect(res.body.data.default_margin).toBe(30)
    expect(pool.query.mock.calls[0][1]).toEqual([USER])
  })

  test.each([
    ['margin > 80', { default_margin: 81 }],
    ['komisi negatif', { fee_gofood: -1 }],
    ['wa bukan angka', { whatsapp: 'abc' }],
    ['nama bertipe objek', { business_name: { a: 1 } }],
  ])('put %s -> 400 tanpa database', async (_n, patch) => {
    const res = await request(app).put(base).set(auth).send({ ...valid, ...patch })
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  test('put valid -> 200 dan user_id dari token', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).put(base).set(auth).send({ ...valid, business_name: 'Toko Kue' })
    expect(res.status).toBe(200)
    expect(pool.query.mock.calls[0][1][0]).toBe(USER)
  })

  test('error database -> 500 tanpa detail', async () => {
    pool.query.mockRejectedValueOnce(new Error('host-rahasia'))
    const res = await request(app).get(base).set(auth)
    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('host-rahasia')
  })
})