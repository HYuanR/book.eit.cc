export default defineNuxtPlugin(() => {
  const router = useRouter()
  const { begin, end } = useTopLoading()

  router.beforeEach((to, from) => {
    if (to.fullPath !== from.fullPath) begin('route')
  })
  router.afterEach(() => {
    end('route')
  })
  router.onError(() => {
    end('route')
  })
})
