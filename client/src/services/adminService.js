import { request } from './http'

export const listReports = async () => (await request({ method: 'get', url: '/admin/reports' })).data
export const hideMessage = async (id, hidden = true) => {
  await request({ method: 'patch', url: `/admin/chat/${id}/hide`, data: { hidden } })
}
export const muteUser = async (id, hours) => {
  await request({ method: 'patch', url: `/admin/users/${id}/mute`, data: { hours } })
}
export const setUserActive = async (id, active) => {
  await request({ method: 'patch', url: `/admin/users/${id}/active`, data: { active } })
}