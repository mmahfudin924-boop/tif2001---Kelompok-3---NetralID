import { request } from './http'

export const getAccount = async () => (await request({ method: 'get', url: '/account' })).data
export const updateAccount = async (payload) =>
  (await request({ method: 'put', url: '/account', data: payload })).data
export const changePassword = async (payload) => {
  await request({ method: 'put', url: '/account/password', data: payload })
}
export const uploadAvatar = async (file) => {
  const form = new FormData()
  form.append('image', file)
  return (await request({ method: 'post', url: '/account/avatar', data: form })).data
}
export const removeAvatar = async () => (await request({ method: 'delete', url: '/account/avatar' })).data