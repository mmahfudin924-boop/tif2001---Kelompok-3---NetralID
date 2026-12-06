const request = require('supertest')

process.env.JWT_SECRET = 'secret-khusus-test'

jest.mock('../src/services/storage', () => ({
  uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn(),
}))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))

// Peran bisa diganti per tes lewat variabel yang diawali "mock"
let mockRole = 'admin'
const ACTOR = '11111111-1111-4111-8111-111111111111'
jest.mock('../src/middlewares/verifyToken', () => (req, res, next) => {
  req.user = { id: '11111111-1111-4111-8111-111111111111', role: mockRole }
  next()
})

const pool = require('../src/config/db')

beforeEach(() => {
  mockRole = 'admin'
  pool.query.mockReset()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

const app = require('../src/app')

const TARGET = '22222222-2222-4222-8222-222222222222'
const MSG = '3f2b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'
const base = '/api/v1/admin'

const wroteAudit = () => pool.query.mock.calls.some(([sql]) => /INSERT INTO audit_log/i.test(sql))
const anyWrite = () => pool.query.mock.calls.length > 0

describe('Admin: akses berdasarkan peran', () => {
  test.each([
    ['get', `${base}/reports`],
    ['patch', `${base}/chat/${MSG}/hide`],
    ['patch', `${base}/users/${TARGET}/mute`],
    ['patch', `${base}/users/${TARGET}/active`],
  ])('user biasa: %s %s -> 403 tanpa query', async (m, url) => {
    mockRole = 'user'
    const res = await request(app)[m](url).send({ hours: 1, active: false })
    expect(res.status).toBe(403)
    expect(anyWrite()).toBe(false)
  })
})

describe('Admin: laporan', () => {
  test('admin melihat daftar laporan', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ message_id: MSG, body: 'spam', reports: 2 }] })
    const res = await request(app).get(`${base}/reports`)
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(1)
    expect(pool.query.mock.calls[0][0]).toMatch(/resolved\s*=\s*false/i)
  })

  test('error database -> 500 tanpa detail', async () => {
    pool.query.mockRejectedValueOnce(new Error('host-rahasia'))
    const res = await request(app).get(`${base}/reports`)
    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('host-rahasia')
  })
})

describe('Admin: sembunyikan pesan', () => {
  test('id bukan UUID -> 404 tanpa query', async () => {
    const res = await request(app).patch(`${base}/chat/x/hide`).send({})
    expect(res.status).toBe(404)
    expect(anyWrite()).toBe(false)
  })

  test('pesan tidak ada -> 404 dan tidak ada audit', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).patch(`${base}/chat/${MSG}/hide`).send({})
    expect(res.status).toBe(404)
    expect(wroteAudit()).toBe(false)
  })

  test('sembunyikan -> 200, laporan diselesaikan, audit tercatat', async () => {
    pool.query.mockResolvedValue({ rows: [{ id: MSG }] })
    const res = await request(app).patch(`${base}/chat/${MSG}/hide`).send({})
    expect(res.status).toBe(200)
    expect(pool.query.mock.calls[0][1]).toEqual([true, ACTOR, MSG])
    expect(pool.query.mock.calls.some(([sql]) => /UPDATE chat_reports SET resolved = true/i.test(sql))).toBe(true)
    expect(wroteAudit()).toBe(true)
  })

  test('pulihkan (hidden:false) -> 200 dan hidden_by dikosongkan', async () => {
    pool.query.mockResolvedValue({ rows: [{ id: MSG }] })
    const res = await request(app).patch(`${base}/chat/${MSG}/hide`).send({ hidden: false })
    expect(res.status).toBe(200)
    expect(pool.query.mock.calls[0][1]).toEqual([false, null, MSG])
    expect(wroteAudit()).toBe(true)
  })
})

describe('Admin: bisukan pengguna', () => {
  test.each([
    ['negatif', { hours: -1 }],
    ['lebih dari 720', { hours: 721 }],
    ['bukan angka', { hours: 'abc' }],
    ['desimal', { hours: 1.5 }],
    ['kosong', {}],
  ])('jam %s -> 400 tanpa query', async (_n, payload) => {
    const res = await request(app).patch(`${base}/users/${TARGET}/mute`).send(payload)
    expect(res.status).toBe(400)
    expect(anyWrite()).toBe(false)
  })

  test('id bukan UUID -> 404', async () => {
    const res = await request(app).patch(`${base}/users/x/mute`).send({ hours: 1 })
    expect(res.status).toBe(404)
    expect(anyWrite()).toBe(false)
  })

  test('menindak diri sendiri -> 400 tanpa query', async () => {
    const res = await request(app).patch(`${base}/users/${ACTOR}/mute`).send({ hours: 1 })
    expect(res.status).toBe(400)
    expect(anyWrite()).toBe(false)
  })

  test('pengguna tidak ada -> 404', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const res = await request(app).patch(`${base}/users/${TARGET}/mute`).send({ hours: 1 })
    expect(res.status).toBe(404)
    expect(wroteAudit()).toBe(false)
  })

  test('admin menindak admin lain -> 403 tanpa audit', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'admin' }] })
    const res = await request(app).patch(`${base}/users/${TARGET}/mute`).send({ hours: 1 })
    expect(res.status).toBe(403)
    expect(wroteAudit()).toBe(false)
    expect(pool.query).toHaveBeenCalledTimes(1)
  })

  test('super_admin boleh menindak admin', async () => {
    mockRole = 'super_admin'
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'admin' }] })
      .mockResolvedValue({ rows: [] })
    const res = await request(app).patch(`${base}/users/${TARGET}/mute`).send({ hours: 2 })
    expect(res.status).toBe(200)
    expect(wroteAudit()).toBe(true)
  })

  test('admin membisukan user -> 200, jam jadi parameter, audit tercatat', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'user' }] })
      .mockResolvedValue({ rows: [] })
    const res = await request(app).patch(`${base}/users/${TARGET}/mute`).send({ hours: 24 })
    expect(res.status).toBe(200)
    expect(pool.query.mock.calls[1][1]).toEqual([24, TARGET])
    expect(pool.query.mock.calls[1][0]).not.toMatch(/\b24\b/)
    expect(wroteAudit()).toBe(true)
  })

  test('hours 0 mencabut bisu', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'user' }] })
      .mockResolvedValue({ rows: [] })
    const res = await request(app).patch(`${base}/users/${TARGET}/mute`).send({ hours: 0 })
    expect(res.status).toBe(200)
    expect(res.body.message).toMatch(/dicabut/i)
  })
})

describe('Admin: blokir pengguna', () => {
  test.each([
    ['string', { active: 'false' }],
    ['angka', { active: 0 }],
    ['kosong', {}],
  ])('active %s -> 400 tanpa query', async (_n, payload) => {
    const res = await request(app).patch(`${base}/users/${TARGET}/active`).send(payload)
    expect(res.status).toBe(400)
    expect(anyWrite()).toBe(false)
  })

  test('menindak diri sendiri -> 400', async () => {
    const res = await request(app).patch(`${base}/users/${ACTOR}/active`).send({ active: false })
    expect(res.status).toBe(400)
    expect(anyWrite()).toBe(false)
  })

  test('admin memblokir admin lain -> 403', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'admin' }] })
    const res = await request(app).patch(`${base}/users/${TARGET}/active`).send({ active: false })
    expect(res.status).toBe(403)
    expect(wroteAudit()).toBe(false)
  })

  test('admin memblokir user -> 200 dan audit user.block', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'user' }] })
      .mockResolvedValue({ rows: [] })
    const res = await request(app).patch(`${base}/users/${TARGET}/active`).send({ active: false })
    expect(res.status).toBe(200)
    expect(pool.query.mock.calls[1][1]).toEqual([false, TARGET])
    const audit = pool.query.mock.calls.find(([sql]) => /INSERT INTO audit_log/i.test(sql))
    expect(audit[1]).toEqual([ACTOR, 'user.block', TARGET, null])
  })

  test('mengaktifkan kembali -> audit user.activate', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: TARGET, role: 'user' }] })
      .mockResolvedValue({ rows: [] })
    const res = await request(app).patch(`${base}/users/${TARGET}/active`).send({ active: true })
    expect(res.status).toBe(200)
    const audit = pool.query.mock.calls.find(([sql]) => /INSERT INTO audit_log/i.test(sql))
    expect(audit[1][1]).toBe('user.activate')
  })
})