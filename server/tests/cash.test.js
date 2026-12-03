const request = require('supertest')

process.env.JWT_SECRET = 'secret-khusus-test'

jest.mock('../src/services/storage', () => ({
  uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn(),
}))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
const pool = require('../src/config/db')

beforeEach(() => {
  pool.query.mockReset()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

const app = require('../src/app')
const jwt = require('jsonwebtoken')

const USER = '11111111-1111-4111-8111-111111111111'
const ID = '3f2b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'
const auth = { Authorization: `Bearer ${jwt.sign({ id: USER }, process.env.JWT_SECRET)}` }
const base = '/api/v1/cash'
const valid = { type: 'keluar', category: 'Bahan baku', entry_date: '2026-12-03', amount: 50000, note: 'Tepung' }

describe('Kas: auth', () => {
  test.each([['get', base], ['post', base], ['put', `${base}/${ID}`], ['delete', `${base}/${ID}`]])(
    '%s tanpa token -> 401', async (m, url) => {
      expect((await request(app)[m](url)).status).toBe(401)
    })
})

describe('Kas: validasi', () => {
  test.each([
    ['jenis salah', { ...valid, type: 'lain' }],
    ['kategori tidak cocok dengan jenis', { ...valid, category: 'Penjualan' }],
    ['tanggal salah', { ...valid, entry_date: 'kemarin' }],
    ['jumlah 0', { ...valid, amount: 0 }],
    ['jumlah negatif', { ...valid, amount: -5 }],
    ['catatan > 200', { ...valid, note: 'x'.repeat(201) }],
    ['catatan objek', { ...valid, note: { a: 1 } }],
  ])('%s -> 400 tanpa database', async (_n, body) => {
    const res = await request(app).post(base).set(auth).send(body)
    expect(res.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })
})

describe('Kas: list', () => {
  test('format bulan salah -> 400', async () => {
    expect((await request(app).get(`${base}?month=desember`).set(auth)).status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  test('mengembalikan ringkasan dan saldo dari database', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: ID, entry_date: '2026-12-03', type: 'keluar', category: 'Bahan baku', amount: 50000, note: null }] })
      .mockResolvedValueOnce({ rows: [{ total_in: 200000, total_out: 50000 }] })
      .mockResolvedValueOnce({ rows: [{ date: '2026-12-03', total_in: 200000, total_out: 50000 }] })
      .mockResolvedValueOnce({ rows: [{ category: 'Bahan baku', total: 50000 }] })
    const res = await request(app).get(`${base}?month=2026-12`).set(auth)
    expect(res.status).toBe(200)
    expect(res.body.data.summary).toEqual({ totalIn: 200000, totalOut: 50000, balance: 150000 })
    for (const [sql, params] of pool.query.mock.calls) {
      expect(sql).toMatch(/user_id = \$1/)
      expect(params).toEqual([USER, '2026-12-01'])
    }
  })
})

describe('Kas: create, update, delete', () => {
  test('create valid -> 201 dengan user_id dari token', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: ID }] })
    const res = await request(app).post(base).set(auth).send(valid)
    expect(res.status).toBe(201)
    expect(pool.query.mock.calls[0][1][0]).toBe(USER)
  })
  test('id bukan UUID -> 404 tanpa database', async () => {
    expect((await request(app).put(`${base}/x`).set(auth).send(valid)).status).toBe(404)
    expect((await request(app).delete(`${base}/x`).set(auth)).status).toBe(404)
    expect(pool.query).not.toHaveBeenCalled()
  })
  test('update dan delete milik orang lain/tidak ada -> 404', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    expect((await request(app).put(`${base}/${ID}`).set(auth).send(valid)).status).toBe(404)
    expect((await request(app).delete(`${base}/${ID}`).set(auth)).status).toBe(404)
  })
  test('error database -> 500 tanpa detail', async () => {
    pool.query.mockRejectedValueOnce(new Error('host-rahasia'))
    const res = await request(app).post(base).set(auth).send(valid)
    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('host-rahasia')
  })
})