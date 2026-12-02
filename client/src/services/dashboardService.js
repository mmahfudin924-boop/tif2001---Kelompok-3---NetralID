import api from './api'
import { ApiError } from './ingredientService'

const TOKEN_KEY = 'token'

// Respons: { message, data: { totalIngredients, totalValue, byCategory } }
export const getSummary = async () => {
  const token = localStorage.getItem(TOKEN_KEY)
  try {
    const response = await api.request({
      method: 'get',
      url: '/dashboard/summary',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    return response.data
  } catch (err) {
    if (err.response) {
      throw new ApiError(err.response.data?.message || 'Terjadi kesalahan', err.response.status, err.response.data?.errors)
    }
    throw new ApiError('Tidak dapat terhubung ke server', 0)
  }
}
