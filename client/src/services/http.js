import api from './api'
import { ApiError } from './ingredientService'

export const request = async (config) => {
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

      // Akun diblokir admin: keluarkan pengguna dan tampilkan alasannya di halaman login
      if (err.response.status === 403 && body?.message === 'Akun dinonaktifkan') {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        window.location.assign('/login?blocked=1')
      }

      throw new ApiError(body?.message || 'Terjadi kesalahan', err.response.status, body?.errors)
    }
    throw new ApiError('Tidak dapat terhubung ke server', 0)
  }
}