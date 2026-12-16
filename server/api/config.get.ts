import { setResponseHeader } from 'h3'
import { filterDashboardConfig } from '../../shared/utils/dashboard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const runtime = useRuntimeConfig(event)
  const config = await loadDashboardConfig(runtime)
  const visitor = getVisitor(event, runtime.trustProxy)
  return filterDashboardConfig(config, visitor.ip, {
    hasForwardedFor: visitor.hasForwardedFor,
  })
})
