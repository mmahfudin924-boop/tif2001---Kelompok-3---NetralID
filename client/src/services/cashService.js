import api from './api'
import { ApiError } from './ingredientService'

const request = async (config) => {
  const token = localStorage.getItem('token')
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

export const getCash = async (month) => (await request({ method: 'get', url: '/cash', params: { month } })).data
export const createCash = async (payload) => (await request({ method: 'post', url: '/cash', data: payload })).data
export const updateCash = async (id, payload) =>
  (await request({ method: 'put', url: `/cash/${id}`, data: payload })).data
export const deleteCash = async (id) => {
  await request({ method: 'delete', url: `/cash/${id}` })
}