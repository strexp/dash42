import { getRequestHeader, getRequestIP, type H3Event } from 'h3'
import type { VisitorInfo } from '../../shared/types/dashboard'
import { resolveVisitorIp } from '../../shared/utils/ip'

/**
 * Resolves the visitor IP, honoring X-Forwarded-For only when the direct
 * socket belongs to a trusted proxy (configuration via NUXT_TRUST_PROXY).
 */
export function getVisitor(event: H3Event, trustProxy: unknown): VisitorInfo {
  const forwardedFor = getRequestHeader(event, 'x-forwarded-for') ?? null
  const resolved = resolveVisitorIp({
    socketAddress: getRequestIP(event, { xForwardedFor: false }) ?? null,
    forwardedFor,
    realIp: getRequestHeader(event, 'x-real-ip') ?? null,
    trustProxy,
  })
  return {
    ...resolved,
    hasForwardedFor: Boolean(forwardedFor?.trim()),
  }
}
