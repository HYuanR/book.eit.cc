import { loadBooks, toBookSummary } from '../../utils/library'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return loadBooks().map(toBookSummary)
})
