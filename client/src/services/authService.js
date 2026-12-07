import api from './api'

const getErrorMessage = (error, fallback) => {
  if (error.response && error.response.data && error.response.data.message) {
    return error.response.data.message
  }
  if (error.request) {
    return 'Tidak dapat terhubung ke server. Coba lagi nanti.'
  }
  return fallback
}

export const registerUser = async ({ name, email, password, captchaToken }) => {
  try {
    const response = await api.post('/auth/register', { name, email, password, captchaToken })
    return response.data
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Registrasi gagal'), { cause: error })
  }
}

export const loginUser = async ({ email, password, captchaToken }) => {
  let response
  try {
    response = await api.post('/auth/login', { email, password, captchaToken })
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Login gagal'), { cause: error })
  }

  localStorage.setItem('token', response.data.token)
  localStorage.setItem('user', JSON.stringify(response.data.user))
  return response.data
}
export const verifyEmail = async ({ email, code }) => {
  try {
    return (await api.post('/auth/verify-email', { email, code })).data
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Verifikasi gagal'), { cause: error })
  }
}

export const resendCode = async ({ email }) => {
  try {
    return (await api.post('/auth/resend-code', { email })).data
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Gagal mengirim ulang kode'), { cause: error })
  }
}