import ipaddr from 'ipaddr.js'
import type { VisitorSource } from '../types/dashboard'

export type IpFamily = 4 | 6

export interface ParsedIp {
  family: IpFamily
  value: bigint
}

export interface IpRule {
  family: IpFamily
  prefix: number
  network: bigint
}

export type TrustProxyPolicy =
  { mode: 'none' } | { mode: 'all' } | { mode: 'list'; rules: IpRule[] }

export interface VisitorResolutionInput {
  socketAddress?: string | null
  forwardedFor?: string | string[] | null
  realIp?: string | null
  trustProxy?: unknown
}

export interface ResolvedVisitor {
  ip: string | null
  source: VisitorSource
  trustedProxy: boolean
}

const LOOPBACK_RULES = ['127.0.0.0/8', '::1/128']
const BYTE_MASK = BigInt(0xff)
const BYTE_BITS = BigInt(8)

function cleanAddress(input: string): string {
  let value = input.trim()
  if (!value) return ''

  if (value.startsWith('[')) {
    const bracketEnd = value.indexOf(']')
    if (bracketEnd === -1) return ''
    value = value.slice(1, bracketEnd)
  } else {
    const parts = value.split(':')
    if (parts.length === 2 && parts[0]?.includes('.') && /^\d+$/.test(parts[1] ?? '')) {
      value = parts[0]
    }
  }

  const zoneIndex = value.indexOf('%')
  if (zoneIndex !== -1) value = value.slice(0, zoneIndex)
  return value.toLowerCase()
}

function bytesToBigInt(bytes: number[]): bigint {
  let result = BigInt(0)
  for (const byte of bytes) {
    result = (result << BYTE_BITS) | BigInt(byte)
  }
  return result
}

function bigIntToBytes(value: bigint, length: number): number[] {
  const bytes = Array<number>(length).fill(0)
  let remaining = value
  for (let index = length - 1; index >= 0; index -= 1) {
    bytes[index] = Number(remaining & BYTE_MASK)
    remaining >>= BYTE_BITS
  }
  return bytes
}

function maskNetwork(value: bigint, bitLength: number, prefix: number): bigint {
  if (prefix === 0) return BigInt(0)
  const hostBits = BigInt(bitLength - prefix)
  return (value >> hostBits) << hostBits
}

function parseAddress(value: string): ParsedIp | null {
  try {
    if (!value.includes(':')) {
      if (!ipaddr.IPv4.isValidFourPartDecimal(value)) return null
      return { family: 4, value: bytesToBigInt(ipaddr.IPv4.parse(value).toByteArray()) }
    }

    let address = ipaddr.parse(value)
    // Fold IPv4-mapped IPv6 addresses (::ffff:192.0.2.1) into plain IPv4.
    if (address instanceof ipaddr.IPv6 && address.isIPv4MappedAddress()) {
      address = address.toIPv4Address()
    }
    return {
      family: address.kind() === 'ipv4' ? 4 : 6,
      value: bytesToBigInt(address.toByteArray()),
    }
  } catch {
    return null
  }
}

export function parseIp(input: string | null | undefined): ParsedIp | null {
  if (!input) return null
  const value = cleanAddress(input)
  return value ? parseAddress(value) : null
}

export function formatIp(ip: ParsedIp): string {
  const length = ip.family === 4 ? 4 : 16
  return ipaddr.fromByteArray(bigIntToBytes(ip.value, length)).toString()
}

export function normalizeIp(input: string | null | undefined): string | null {
  const parsed = parseIp(input)
  return parsed ? formatIp(parsed) : null
}

export function parseIpRule(input: string): IpRule | null {
  const value = input.trim()
  if (!value) return null

  if (!value.includes('/')) {
    const ip = parseIp(value)
    if (!ip) return null
    return { family: ip.family, prefix: ip.family === 4 ? 32 : 128, network: ip.value }
  }

  try {
    const [address, prefix] = ipaddr.parseCIDR(value)
    const family: IpFamily = address.kind() === 'ipv4' ? 4 : 6
    const bitLength = family === 4 ? 32 : 128
    const network = maskNetwork(bytesToBigInt(address.toByteArray()), bitLength, prefix)
    return { family, prefix, network }
  } catch {
    return null
  }
}

export function ipMatchesRule(ip: ParsedIp, rule: IpRule): boolean {
  if (ip.family !== rule.family) return false
  const bitLength = ip.family === 4 ? 32 : 128
  return maskNetwork(ip.value, bitLength, rule.prefix) === rule.network
}

export function isIpAllowed(
  ip: string | null | undefined,
  filter?: { allow?: string[]; deny?: string[] },
): boolean {
  if (!filter) return true

  const allow = (filter.allow ?? []).map((rule) => rule.trim()).filter(Boolean)
  const deny = (filter.deny ?? []).map((rule) => rule.trim()).filter(Boolean)
  if (allow.length === 0 && deny.length === 0) return true

  const parsedIp = parseIp(ip)

  if (deny.length > 0) {
    const denied = deny.some((rule) => {
      if (rule === '*') return true
      if (!parsedIp) return false
      const parsedRule = parseIpRule(rule)
      return parsedRule !== null && ipMatchesRule(parsedIp, parsedRule)
    })
    if (denied) return false
  }

  if (allow.length === 0) return true
  if (allow.includes('*')) return true
  if (!parsedIp) return false

  return allow.some((rule) => {
    const parsedRule = parseIpRule(rule)
    return parsedRule !== null && ipMatchesRule(parsedIp, parsedRule)
  })
}

export function parseTrustProxy(value: unknown): TrustProxyPolicy {
  if (value === true) return { mode: 'all' }
  if (value === false || value === null || value === undefined) return { mode: 'none' }

  const normalized = String(value).trim().toLowerCase()
  if (!normalized || ['false', 'off', 'no', 'none', '0'].includes(normalized)) {
    return { mode: 'none' }
  }
  if (['true', 'on', 'yes', 'all', '1'].includes(normalized)) return { mode: 'all' }

  const source = normalized
    .split(',')
    .flatMap((token) => (token.trim() === 'loopback' ? LOOPBACK_RULES : [token.trim()]))
  const rules = source
    .map((token) => parseIpRule(token.trim()))
    .filter((rule): rule is IpRule => rule !== null)

  return rules.length > 0 ? { mode: 'list', rules } : { mode: 'none' }
}

function isTrusted(ip: ParsedIp, policy: TrustProxyPolicy): boolean {
  if (policy.mode === 'none') return false
  if (policy.mode === 'all') return true
  return policy.rules.some((rule) => ipMatchesRule(ip, rule))
}

function parseForwardedFor(value: VisitorResolutionInput['forwardedFor']): ParsedIp[] {
  if (!value) return []
  const raw = Array.isArray(value) ? value.join(',') : value
  return raw
    .split(',')
    .map((entry) => parseIp(entry))
    .filter((entry): entry is ParsedIp => entry !== null)
}

export function resolveVisitorIp(input: VisitorResolutionInput): ResolvedVisitor {
  const socket = parseIp(input.socketAddress)
  if (!socket) {
    return { ip: null, source: 'unavailable', trustedProxy: false }
  }

  const policy = parseTrustProxy(input.trustProxy)
  if (!isTrusted(socket, policy)) {
    return { ip: formatIp(socket), source: 'socket', trustedProxy: false }
  }

  // Walk the proxy chain from right to left. The first address that is not a
  // trusted proxy is the closest address our proxy actually observed.
  const forwarded = parseForwardedFor(input.forwardedFor)
  for (let index = forwarded.length - 1; index >= 0; index -= 1) {
    const candidate = forwarded[index]
    if (candidate && !isTrusted(candidate, policy)) {
      return { ip: formatIp(candidate), source: 'x-forwarded-for', trustedProxy: true }
    }
  }
  if (forwarded.length > 0 && forwarded[0]) {
    return { ip: formatIp(forwarded[0]), source: 'x-forwarded-for', trustedProxy: true }
  }

  const realIp = parseIp(input.realIp)
  if (realIp) {
    return { ip: formatIp(realIp), source: 'x-real-ip', trustedProxy: true }
  }

  return { ip: formatIp(socket), source: 'socket', trustedProxy: true }
}
