const request = require('supertest')
process.env.JWT_SECRET = 'secret-khusus-test'
jest.mock('../src/services/storage', () => ({ uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn() }))
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
const pool = require('../src/config/db')
const app = require('../src/app')

const ID = '3f2b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'
const RID = '4a3b8c1e-5a4d-4b7e-9c10-1a2b3c4d5e6f'

test.each([
  ['get', '/api/v1/ingredients'], ['post', '/api/v1/ingredients'],
  ['put', `/api/v1/ingredients/${ID}`], ['delete', `/api/v1/ingredients/${ID}`],
  ['get', `/api/v1/ingredients/${ID}/history`], ['post', `/api/v1/ingredients/${ID}/image`],
  ['get', '/api/v1/dashboard/summary'],
  ['get', '/api/v1/products'], ['post', '/api/v1/products'],
  ['put', `/api/v1/products/${ID}`], ['delete', `/api/v1/products/${ID}`],
  ['get', '/api/v1/cash'], ['post', '/api/v1/cash'],
  ['put', `/api/v1/cash/${ID}`], ['delete', `/api/v1/cash/${ID}`],
  ['get', '/api/v1/settings'], ['put', '/api/v1/settings'],
  ['get', '/api/v1/forum'], ['post', '/api/v1/forum'],
  ['get', `/api/v1/forum/${ID}`], ['delete', `/api/v1/forum/${ID}`],
  ['post', `/api/v1/forum/${ID}/replies`], ['delete', `/api/v1/forum/${ID}/replies/${RID}`],
  ['get', '/api/v1/account'], ['put', '/api/v1/account'], ['put', '/api/v1/account/password'],
  ['post', '/api/v1/account/avatar'], ['delete', '/api/v1/account/avatar'],
  ['get', '/api/v1/chat'], ['post', '/api/v1/chat'], ['post', `/api/v1/chat/${ID}/report`],
])('%s %s tanpa token -> 401 dan tanpa query', async (m, u) => {
  const res = await request(app)[m](u)
  expect(res.status).toBe(401)
  expect(pool.query).not.toHaveBeenCalled()
})

test('token palsu -> 401', async () => {
  expect((await request(app).get('/api/v1/settings').set({ Authorization: 'Bearer palsu' })).status).toBe(401)
})