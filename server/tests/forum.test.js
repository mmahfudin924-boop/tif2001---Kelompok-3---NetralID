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
const ID = '3f2b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'
const RID = '4a3b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'
const auth = { Authorization: `Bearer ${jwt.sign({ id: USER }, process.env.JWT_SECRET)}` }
const base = '/api/v1/forum'

describe('forum: auth', () => {
  test.each([
    ['get', base], ['post', base], ['get', `${base}/${ID}`], ['delete', `${base}/${ID}`],
    ['post', `${base}/${ID}/replies`], ['delete', `${base}/${ID}/replies/${RID}`],
  ])('%s %s tanpa token -> 401', async (m, u) => {
    expect((await request(app)[m](u)).status).toBe(401)
  })
})

describe('forum: validasi', () => {
  test.each([
    ['judul kosong', { title: '', body: 'isi' }],
    ['isi kosong', { title: 'judul', body: '  ' }],
    ['judul > 120', { title: 'x'.repeat(121), body: 'isi' }],
    ['isi > 2000', { title: 'judul', body: 'x'.repeat(2001) }],
    ['judul bertipe objek', { title: { a: 1 }, body: 'isi' }],
  ])('topik %s -> 400 tanpa database', async (_n, body) => {
    expect((await request(app).post(base).set(auth).send(body)).status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })
  test('balasan kosong -> 400', async () => {
    expect((await request(app).post(`${base}/${ID}/replies`).set(auth).send({ body: '' })).status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })
})

describe('forum: akses', () => {
  test('id bukan UUID -> 404 tanpa database', async () => {
    expect((await request(app).get(`${base}/x`).set(auth)).status).toBe(404)
    expect((await request(app).delete(`${base}/x`).set(auth)).status).toBe(404)
    expect(pool.query).not.toHaveBeenCalled()
  })
  test('hapus topik milik orang lain -> 404 (filter user_id)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    expect((await request(app).delete(`${base}/${ID}`).set(auth)).status).toBe(404)
    expect(pool.query.mock.calls[0][1]).toEqual([ID, USER])
  })
  test('hapus balasan milik orang lain -> 404', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    expect((await request(app).delete(`${base}/${ID}/replies/${RID}`).set(auth)).status).toBe(404)
    expect(pool.query.mock.calls[0][1]).toEqual([RID, ID, USER])
  })
  test('balas topik yang tidak ada -> 404', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    expect((await request(app).post(`${base}/${ID}/replies`).set(auth).send({ body: 'hai' })).status).toBe(404)
  })
})

describe('forum: daftar dan buat', () => {
  test('list memuat meta paginasi', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ n: 23 }] }).mockResolvedValueOnce({ rows: [] })
    const res = await request(app).get(`${base}?page=2`).set(auth)
    expect(res.status).toBe(200)
    expect(res.body.meta).toMatchObject({ totalRows: 23, totalPages: 3, currentPage: 2, limit: 10 })
  })
  test('buat topik valid -> 201, user dari token', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: ID }] })
    const res = await request(app).post(base).set(auth).send({ title: 'Tanya HPP', body: 'Bagaimana?' })
    expect(res.status).toBe(201)
    expect(pool.query.mock.calls[0][1][0]).toBe(USER)
  })
  test('error database -> 500 tanpa detail', async () => {
    pool.query.mockRejectedValueOnce(new Error('host-rahasia'))
    const res = await request(app).get(base).set(auth)
    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('host-rahasia')
  })
})