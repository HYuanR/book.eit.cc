import resources from '../../config/resources.json'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return resources
})
