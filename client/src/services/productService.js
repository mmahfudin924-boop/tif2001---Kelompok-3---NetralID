import api from './api'
import { ApiError } from './ingredientService'

const TOKEN_KEY = 'token'

const request = async (config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  try {
    const response = await api.request({
      ...config,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    return response.data
  } catch (err) {
    if (err.response) {
      const body = err.response.data
      throw new ApiError(body?.message || 'Terjadi kesalahan', err.response.status, body?.errors)
    }
    throw new ApiError('Tidak dapat terhubung ke server', 0)
  }
}

export const listProducts = async () => (await request({ method: 'get', url: '/products' })).data
export const createProduct = async (payload) =>
  (await request({ method: 'post', url: '/products', data: payload })).data
export const updateProduct = async (id, payload) =>
  (await request({ method: 'put', url: `/products/${id}`, data: payload })).data
export const deleteProduct = async (id) => {
  await request({ method: 'delete', url: `/products/${id}` })
}