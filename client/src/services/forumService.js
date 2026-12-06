import { request } from './http'

export const listTopics = async (page = 1) => {
  const body = await request({ method: 'get', url: '/forum', params: { page } })
  return { items: body.data, meta: body.meta }
}
export const createTopic = async (payload) =>
  (await request({ method: 'post', url: '/forum', data: payload })).data
export const getTopic = async (id) => (await request({ method: 'get', url: `/forum/${id}` })).data
export const deleteTopic = async (id) => {
  await request({ method: 'delete', url: `/forum/${id}` })
}
export const addReply = async (id, body) =>
  (await request({ method: 'post', url: `/forum/${id}/replies`, data: { body } })).data
export const deleteReply = async (id, replyId) => {
  await request({ method: 'delete', url: `/forum/${id}/replies/${replyId}` })
}