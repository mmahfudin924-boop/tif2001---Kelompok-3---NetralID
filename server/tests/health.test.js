const request = require('supertest')
process.env.JWT_SECRET = 'secret-khusus-test'
jest.mock('../src/config/db', () => ({ query: jest.fn(), connect: jest.fn() }))
jest.mock('../src/services/storage', () => ({ uploadImage: jest.fn(), removeByUrl: jest.fn(), pathFromPublicUrl: jest.fn() }))
const app = require('../src/app')

test('health -> 200 tanpa token dan tanpa query', async () => {
  const res = await request(app).get('/api/v1/health')
  expect(res.status).toBe(200)
  expect(res.body.status).toBe('ok')
})