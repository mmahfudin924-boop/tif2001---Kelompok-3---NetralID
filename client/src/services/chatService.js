import { request } from './http'

export const listMessages = async (after) =>
  (await request({ method: 'get', url: '/chat', params: after ? { after } : {} })).data
export const sendMessage = async (body) =>
  (await request({ method: 'post', url: '/chat', data: { body } })).data
export const reportMessage = async (id, reason) => {
  await request({ method: 'post', url: `/chat/${id}/report`, data: { reason } })
}