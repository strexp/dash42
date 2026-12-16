import { describe, expect, it } from 'vitest'
import {
  formatIp,
  ipMatchesRule,
  isIpAllowed,
  normalizeIp,
  parseIp,
  parseIpRule,
  parseTrustProxy,
  resolveVisitorIp,
} from '../shared/utils/ip'

describe('parseIp', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['0.0.0.0', '0.0.0.0'],
    ['255.255.255.255', '255.255.255.255'],
    ['2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::1'],
    ['2001:db8::', '2001:db8::'],
    ['::1', '::1'],
    ['::', '::'],
    ['fe80::1%eth0', 'fe80::1'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeIp(input)).toBe(expected)
  })

  it('handles bracketed IPv6 addresses and ports', () => {
    expect(normalizeIp('[2001:db8::1]:443')).toBe('2001:db8::1')
    expect(normalizeIp('203.0.113.9:8080')).toBe('203.0.113.9')
  })

  it('folds IPv4-mapped IPv6 addresses into IPv4', () => {
    expect(parseIp('::ffff:192.0.2.128')).toEqual({
      family: 4,
      value: BigInt(0xc0000280),
    })
    expect(normalizeIp('::ffff:127.0.0.1')).toBe('127.0.0.1')
  })

  it.each([
    '',
    'localhost',
    '256.0.0.1',
    '1.2.3',
    '1.2.3.4.5',
    '2001:db8',
    '1:::2',
    '1::2::3',
    '2001:db8::1/64',
    'gggg::1',
    '[2001:db8::1',
  ])('rejects invalid address %j', (input) => {
    expect(parseIp(input)).toBeNull()
  })

  it('formats parsed addresses back into canonical strings', () => {
    const parsed = parseIp('2001:0db8:0:0:1:0:0:1')
    expect(parsed).not.toBeNull()
    expect(formatIp(parsed!)).toBe('2001:db8::1:0:0:1')
  })
})

describe('IP rules', () => {
  it('matches IPv4 CIDR ranges at the boundaries', () => {
    const rule = parseIpRule('203.0.113.0/24')
    expect(rule).not.toBeNull()
    expect(ipMatchesRule(parseIp('203.0.113.0')!, rule!)).toBe(true)
    expect(ipMatchesRule(parseIp('203.0.113.255')!, rule!)).toBe(true)
    expect(ipMatchesRule(parseIp('203.0.114.0')!, rule!)).toBe(false)
    expect(ipMatchesRule(parseIp('203.0.112.255')!, rule!)).toBe(false)
  })

  it('matches IPv6 CIDR ranges', () => {
    const rule = parseIpRule('2001:db8:abcd::/48')
    expect(rule).not.toBeNull()
    expect(ipMatchesRule(parseIp('2001:db8:abcd:ffff::1')!, rule!)).toBe(true)
    expect(ipMatchesRule(parseIp('2001:db8:abce::1')!, rule!)).toBe(false)
  })

  it('handles single addresses and /0', () => {
    expect(ipMatchesRule(parseIp('198.51.100.4')!, parseIpRule('198.51.100.4')!)).toBe(true)
    expect(ipMatchesRule(parseIp('198.51.100.5')!, parseIpRule('198.51.100.4')!)).toBe(false)
    expect(ipMatchesRule(parseIp('203.0.113.8')!, parseIpRule('0.0.0.0/0')!)).toBe(true)
    expect(ipMatchesRule(parseIp('2001:db8::1')!, parseIpRule('::/0')!)).toBe(true)
  })

  it('never matches across address families', () => {
    expect(ipMatchesRule(parseIp('127.0.0.1')!, parseIpRule('::1/128')!)).toBe(false)
    expect(ipMatchesRule(parseIp('::1')!, parseIpRule('127.0.0.0/8')!)).toBe(false)
  })

  it.each([
    '',
    'not-an-ip',
    '203.0.113.0/33',
    '203.0.113.0/-1',
    '203.0.113.0/24/8',
    '203.0.113.0/abc',
    '2001:db8::/129',
  ])('rejects invalid rule %j', (input) => {
    expect(parseIpRule(input)).toBeNull()
  })
})

describe('isIpAllowed', () => {
  it('allows everything when no filter is configured', () => {
    expect(isIpAllowed('203.0.113.7', undefined)).toBe(true)
    expect(isIpAllowed(null, {})).toBe(true)
    expect(isIpAllowed(null, { allow: [], deny: [] })).toBe(true)
  })

  it('implements allow lists as an implicit deny', () => {
    const filter = { allow: ['10.0.0.0/8', '2001:db8::/32'] }
    expect(isIpAllowed('10.20.30.40', filter)).toBe(true)
    expect(isIpAllowed('2001:db8::42', filter)).toBe(true)
    expect(isIpAllowed('203.0.113.7', filter)).toBe(false)
    expect(isIpAllowed(null, filter)).toBe(false)
  })

  it('supports wildcard allow and deny rules', () => {
    expect(isIpAllowed(null, { allow: ['*'] })).toBe(true)
    expect(isIpAllowed('203.0.113.7', { deny: ['*'] })).toBe(false)
  })

  it('lets deny rules win over allow rules', () => {
    const filter = { allow: ['203.0.113.0/24'], deny: ['203.0.113.7'] }
    expect(isIpAllowed('203.0.113.6', filter)).toBe(true)
    expect(isIpAllowed('203.0.113.7', filter)).toBe(false)
  })

  it('accepts normalized and non-normalized visitor IPs', () => {
    const filter = { allow: ['2001:db8::/32'] }
    expect(isIpAllowed('2001:0db8:0:0:0:0:0:5', filter)).toBe(true)
  })
})

describe('parseTrustProxy', () => {
  it('supports disabling trust and trusting every hop', () => {
    expect(parseTrustProxy(false)).toEqual({ mode: 'none' })
    expect(parseTrustProxy('false')).toEqual({ mode: 'none' })
    expect(parseTrustProxy(undefined)).toEqual({ mode: 'none' })
    expect(parseTrustProxy(true)).toEqual({ mode: 'all' })
    expect(parseTrustProxy('true')).toEqual({ mode: 'all' })
  })

  it('uses loopback rules by default', () => {
    const policy = parseTrustProxy('loopback')
    expect(policy.mode).toBe('list')
    if (policy.mode === 'list') {
      expect(policy.rules).toHaveLength(2)
      expect(policy.rules[0]).toMatchObject({ family: 4, prefix: 8 })
      expect(policy.rules[1]).toMatchObject({ family: 6, prefix: 128 })
    }
  })

  it('parses a list of proxy addresses and CIDR ranges', () => {
    const policy = parseTrustProxy('127.0.0.1, 10.0.0.0/8, ::1')
    expect(policy.mode).toBe('list')
    if (policy.mode === 'list') {
      expect(policy.rules).toHaveLength(3)
    }
  })
})

describe('resolveVisitorIp', () => {
  it('ignores forwarding headers from untrusted sockets', () => {
    expect(
      resolveVisitorIp({
        socketAddress: '198.51.100.10',
        forwardedFor: '203.0.113.7',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '198.51.100.10', source: 'socket', trustedProxy: false })
  })

  it('uses X-Forwarded-For when the direct peer is a trusted proxy', () => {
    expect(
      resolveVisitorIp({
        socketAddress: '127.0.0.1',
        forwardedFor: '203.0.113.7',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '203.0.113.7', source: 'x-forwarded-for', trustedProxy: true })
  })

  it('walks proxy chains from right to left', () => {
    expect(
      resolveVisitorIp({
        socketAddress: '127.0.0.1',
        forwardedFor: '203.0.113.7, 10.1.2.3',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '10.1.2.3', source: 'x-forwarded-for', trustedProxy: true })

    expect(
      resolveVisitorIp({
        socketAddress: '127.0.0.1',
        forwardedFor: '203.0.113.7, 10.1.2.3',
        trustProxy: 'loopback, 10.0.0.0/8',
      }),
    ).toEqual({ ip: '203.0.113.7', source: 'x-forwarded-for', trustedProxy: true })
  })

  it('returns the left-most hop when every proxy is trusted', () => {
    expect(
      resolveVisitorIp({
        socketAddress: '127.0.0.1',
        forwardedFor: '203.0.113.7, 10.1.2.3',
        trustProxy: 'true',
      }),
    ).toEqual({ ip: '203.0.113.7', source: 'x-forwarded-for', trustedProxy: true })
  })

  it('falls back to X-Real-IP and then the socket address', () => {
    expect(
      resolveVisitorIp({
        socketAddress: '127.0.0.1',
        realIp: '198.51.100.24',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '198.51.100.24', source: 'x-real-ip', trustedProxy: true })

    expect(
      resolveVisitorIp({
        socketAddress: '127.0.0.1',
        forwardedFor: 'unknown, not-an-ip',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '127.0.0.1', source: 'socket', trustedProxy: true })
  })

  it('supports IPv6 sockets, headers and IPv4-mapped peers', () => {
    expect(
      resolveVisitorIp({
        socketAddress: '::1',
        forwardedFor: '2001:0db8::42',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '2001:db8::42', source: 'x-forwarded-for', trustedProxy: true })

    expect(
      resolveVisitorIp({
        socketAddress: '::ffff:127.0.0.1',
        forwardedFor: '203.0.113.9',
        trustProxy: 'loopback',
      }),
    ).toEqual({ ip: '203.0.113.9', source: 'x-forwarded-for', trustedProxy: true })
  })

  it('reports unavailable when the socket address is missing or invalid', () => {
    expect(resolveVisitorIp({ socketAddress: 'not-an-ip', trustProxy: 'loopback' })).toEqual({
      ip: null,
      source: 'unavailable',
      trustedProxy: false,
    })
  })
})
