import { request } from './http'

export const getSettings = async () => (await request({ method: 'get', url: '/settings' })).data
export const saveSettings = async (payload) =>
  (await request({ method: 'put', url: '/settings', data: payload })).data