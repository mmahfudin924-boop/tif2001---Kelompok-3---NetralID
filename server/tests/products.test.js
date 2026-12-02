const request = require('supertest')

process.env.JWT_SECRET = 'secret-khusus-test'

jest.mock('../src/services/storage', () => ({
  uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn(),
}))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
const pool = require('../src/config/db')

beforeEach(() => {
  pool.query.mockReset()
  pool.connect.mockReset()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

const app = require('../src/app')
const jwt = require('jsonwebtoken')

const USER = '11111111-1111-4111-8111-111111111111'
const auth = { Authorization: `Bearer ${jwt.sign({ id: USER }, process.env.JWT_SECRET)}` }
const base = '/api/v1/products'
const ING = '3f2b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'
const valid = { name: 'Brownies', gas_cost: 1200, labor_cost: 750, waste_percent: 5, margin_percent: 30,
  ingredients: [{ ingredient_id: ING, qty: 500 }] }

describe('Produk: auth', () => {
  test.each([['get', base], ['post', base], ['put', `${base}/${ING}`], ['delete', `${base}/${ING}`]])(
    '%s tanpa token -> 401', async (m, url) => {
      expect((await request(app)[m](url)).status).toBe(401)
    })
})

describe('Produk: validasi', () => {
  test.each([
    ['nama kosong', { ...valid, name: '' }],
    ['tanpa bahan', { ...valid, ingredients: [] }],
    ['qty 0', { ...valid, ingredients: [{ ingredient_id: ING, qty: 0 }] }],
    ['id bahan bukan UUID', { ...valid, ingredients: [{ ingredient_id: '1', qty: 1 }] }],
    ['bahan duplikat', { ...valid, ingredients: [{ ingredient_id: ING, qty: 1 }, { ingredient_id: ING, qty: 2 }] }],
    ['susu > 30', { ...valid, waste_percent: 31 }],
    ['margin > 80', { ...valid, margin_percent: 81 }],
    ['biaya negatif', { ...valid, gas_cost: -1 }],
  ])('%s -> 400 tanpa menyentuh database', async (_n, body) => {
    const res = await request(app).post(base).set(auth).send(body)
    expect(res.status).toBe(400)
    expect(pool.connect).not.toHaveBeenCalled()
  })
})

describe('Produk: create', () => {
  test('bahan milik user lain ditolak 400 dan di-rollback', async () => {
    const client = { query: jest.fn(), release: jest.fn() }
    client.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ n: 0 }] }) // ownsAll
      .mockResolvedValueOnce({}) // ROLLBACK
    pool.connect.mockResolvedValueOnce(client)
    const res = await request(app).post(base).set(auth).send(valid)
    expect(res.status).toBe(400)
    expect(client.query.mock.calls.at(-1)[0]).toBe('ROLLBACK')
    expect(client.release).toHaveBeenCalled()
  })
})

describe('Produk: update dan delete', () => {
  test('id bukan UUID -> 404 tanpa database', async () => {
    expect((await request(app).put(`${base}/x`).set(auth).send(valid)).status).toBe(404)
    expect((await request(app).delete(`${base}/x`).set(auth)).status).toBe(404)
    expect(pool.query).not.toHaveBeenCalled()
  })
  test('delete produk tidak ada -> 404, query memakai user_id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).delete(`${base}/${ING}`).set(auth)
    expect(res.status).toBe(404)
    expect(pool.query.mock.calls[0][1]).toEqual([ING, USER])
  })
})