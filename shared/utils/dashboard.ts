import type {
  DashboardConfig,
  DashboardItem,
  DashboardSection,
  DefaultLinkTarget,
  IpFilter,
  LinkTarget,
  ThemePreference,
} from '../types/dashboard'
import { isIpAllowed, parseIpRule } from './ip'

const LINK_TARGETS = new Set<LinkTarget>(['newtab', 'sametab', 'clipboard'])
const THEMES = new Set<ThemePreference>(['light', 'dark', 'system'])
const DEFAULT_TARGETS = new Set<DefaultLinkTarget>(['newtab', 'sametab'])
const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])
const ICON_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/
const COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

export class DashboardConfigError extends Error {
  readonly path: string

  constructor(path: string, message: string) {
    super(`${path}: ${message}`)
    this.name = 'DashboardConfigError'
    this.path = path
  }
}

function fail(path: string, message: string): never {
  throw new DashboardConfigError(path, message)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function expectRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, 'must be an object')
  return value
}

function readOptionalString(value: unknown, path: string): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') fail(path, 'must be a string')
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function readRequiredString(value: unknown, path: string): string {
  const result = readOptionalString(value, path)
  if (result === undefined) fail(path, 'must not be empty')
  return result
}

function readIcon(value: unknown, path: string): string | undefined {
  const icon = readOptionalString(value, path)
  if (icon === undefined) return undefined
  if (!ICON_NAME_PATTERN.test(icon)) {
    fail(path, 'must be an Iconify name such as "fa6-solid:torii-gate" or "simple-icons:proxmox"')
  }
  return icon
}

function readColor(value: unknown, path: string): string | undefined {
  const color = readOptionalString(value, path)
  if (color === undefined) return undefined
  if (!COLOR_PATTERN.test(color)) {
    fail(path, 'must be a hex color such as "#c23548"')
  }
  return color.toLowerCase()
}

function readTheme(value: unknown): ThemePreference {
  if (value === undefined || value === null) return 'system'
  if (typeof value !== 'string' || !THEMES.has(value as ThemePreference)) {
    fail('theme', 'must be "light", "dark", or "system"')
  }
  return value as ThemePreference
}

function readDefaultTarget(value: unknown): DefaultLinkTarget {
  if (value === undefined || value === null) return 'newtab'
  if (typeof value !== 'string' || !DEFAULT_TARGETS.has(value as DefaultLinkTarget)) {
    fail('defaultTarget', 'must be "newtab" or "sametab"')
  }
  return value as DefaultLinkTarget
}

function readIpRules(value: unknown, path: string): string[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) fail(path, 'must be an array of IP or CIDR strings')

  const seen = new Set<string>()
  const rules: string[] = []
  value.forEach((entry, index) => {
    if (typeof entry !== 'string') fail(`${path}[${index}]`, 'must be a string')
    const rule = entry.trim()
    if (!rule) fail(`${path}[${index}]`, 'must not be empty')
    if (rule !== '*' && !parseIpRule(rule)) {
      fail(`${path}[${index}]`, 'is not a valid IP or CIDR rule')
    }
    if (!seen.has(rule)) {
      seen.add(rule)
      rules.push(rule)
    }
  })
  return rules
}

function readIpFilter(value: unknown, path: string): IpFilter | undefined {
  if (value === undefined || value === null) return undefined
  const raw = expectRecord(value, path)
  const allow = readIpRules(raw.allow, `${path}.allow`)
  const deny = readIpRules(raw.deny, `${path}.deny`)
  if (allow.length === 0 && deny.length === 0) return undefined

  const filter: IpFilter = {}
  if (allow.length > 0) filter.allow = allow
  if (deny.length > 0) filter.deny = deny
  return filter
}

function readInternalFlag(value: unknown, path: string, hasInternalAccess: boolean): boolean {
  if (value === undefined || value === null) return false
  if (typeof value !== 'boolean') fail(path, 'must be a boolean')
  if (value && !hasInternalAccess) {
    fail(path, 'requires a top-level "internalAccess" rule')
  }
  return value
}

function assertSafeUrl(value: string, path: string): void {
  let valid = value.startsWith('/')
  if (!valid) {
    try {
      valid = SAFE_URL_PROTOCOLS.has(new URL(value).protocol)
    } catch {
      valid = false
    }
  }
  if (!valid) fail(path, 'must be an http(s), mailto, or tel URL, or a site path starting with /')
}

function slugify(value: string, fallback: string): string {
  const slug = value
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug || fallback
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base
  let counter = 2
  while (used.has(id)) {
    id = `${base}-${counter}`
    counter += 1
  }
  used.add(id)
  return id
}

function normalizeItem(
  value: unknown,
  path: string,
  usedIds: Set<string>,
  index: number,
  hasInternalAccess: boolean,
): DashboardItem {
  const raw = expectRecord(value, path)
  const title = readRequiredString(raw.title, `${path}.title`)
  const requestedId = readOptionalString(raw.id, `${path}.id`) ?? title
  const id = uniqueId(slugify(requestedId, `item-${index + 1}`), usedIds)
  const description = readOptionalString(raw.description, `${path}.description`)
  const icon = readIcon(raw.icon, `${path}.icon`)

  let target: LinkTarget | undefined
  if (raw.target !== undefined && raw.target !== null) {
    if (typeof raw.target !== 'string' || !LINK_TARGETS.has(raw.target as LinkTarget)) {
      fail(`${path}.target`, 'must be "newtab", "sametab", or "clipboard"')
    }
    target = raw.target as LinkTarget
  }

  const url = readOptionalString(raw.url, `${path}.url`)
  const copy = readOptionalString(raw.copy, `${path}.copy`)
  let resolvedUrl: string | undefined
  let resolvedCopy: string | undefined
  let resolvedTarget: LinkTarget | undefined

  if (target === 'clipboard' || (copy !== undefined && url === undefined)) {
    resolvedCopy = copy ?? url
    if (!resolvedCopy) fail(path, 'clipboard items require either "copy" or "url"')
    resolvedTarget = 'clipboard'
  } else {
    if (copy !== undefined)
      fail(`${path}.copy`, '"copy" is only allowed when target is "clipboard"')
    if (!url) fail(path, 'requires either "url" or "copy"')
    assertSafeUrl(url, `${path}.url`)
    resolvedUrl = url
    if (target) resolvedTarget = target
  }

  const ipFilter = readIpFilter(raw.ipFilter, `${path}.ipFilter`)
  const internal = readInternalFlag(raw.internal, `${path}.internal`, hasInternalAccess)

  const item: DashboardItem = { id, title }
  if (description) item.description = description
  if (icon) item.icon = icon
  if (resolvedUrl) item.url = resolvedUrl
  if (resolvedTarget) item.target = resolvedTarget
  if (resolvedCopy) item.copy = resolvedCopy
  if (ipFilter) item.ipFilter = ipFilter
  if (internal) item.internal = true
  return item
}

function normalizeSection(
  value: unknown,
  path: string,
  usedIds: Set<string>,
  index: number,
  hasInternalAccess: boolean,
): DashboardSection {
  const raw = expectRecord(value, path)
  const title = readRequiredString(raw.title, `${path}.title`)
  const requestedId = readOptionalString(raw.id, `${path}.id`) ?? title
  const id = uniqueId(slugify(requestedId, `section-${index + 1}`), usedIds)
  const description = readOptionalString(raw.description, `${path}.description`)
  const icon = readIcon(raw.icon, `${path}.icon`)
  const color = readColor(raw.color, `${path}.color`)

  let collapsed: boolean | undefined
  if (raw.collapsed !== undefined && raw.collapsed !== null) {
    if (typeof raw.collapsed !== 'boolean') fail(`${path}.collapsed`, 'must be a boolean')
    if (raw.collapsed) collapsed = true
  }

  if (!Array.isArray(raw.items)) fail(`${path}.items`, 'must be an array')
  const itemIds = new Set<string>()
  const items = raw.items.map((item, itemIndex) =>
    normalizeItem(item, `${path}.items[${itemIndex}]`, itemIds, itemIndex, hasInternalAccess),
  )
  const ipFilter = readIpFilter(raw.ipFilter, `${path}.ipFilter`)
  const internal = readInternalFlag(raw.internal, `${path}.internal`, hasInternalAccess)

  const section: DashboardSection = {
    id,
    title,
    ...(description ? { description } : {}),
    ...(icon ? { icon } : {}),
    ...(color ? { color } : {}),
    ...(collapsed ? { collapsed: true } : {}),
    items,
    ...(ipFilter ? { ipFilter } : {}),
    ...(internal ? { internal: true } : {}),
  }
  return section
}

/**
 * Validates raw JSON and returns a normalized dashboard configuration.
 * Throws DashboardConfigError with the offending JSON path on invalid input.
 */
export function normalizeDashboardConfig(input: unknown): DashboardConfig {
  const raw = expectRecord(input, '$')
  if (raw.version !== undefined && raw.version !== null && raw.version !== 1) {
    fail('version', 'only version 1 is supported')
  }

  const title = readRequiredString(raw.title, 'title')
  const description = readOptionalString(raw.description, 'description')
  const icon = readIcon(raw.icon, 'icon')
  const footer = readOptionalString(raw.footer, 'footer')
  const theme = readTheme(raw.theme)
  const defaultTarget = readDefaultTarget(raw.defaultTarget)
  const ipFilter = readIpFilter(raw.ipFilter, 'ipFilter')
  const internalAccess = readIpFilter(raw.internalAccess, 'internalAccess')

  if (!Array.isArray(raw.sections)) fail('sections', 'must be an array')
  const sectionIds = new Set<string>()
  const hasInternalAccess = internalAccess !== undefined
  const sections = raw.sections.map((section, index) =>
    normalizeSection(section, `sections[${index}]`, sectionIds, index, hasInternalAccess),
  )

  return {
    version: 1,
    title,
    ...(description ? { description } : {}),
    ...(icon ? { icon } : {}),
    ...(footer ? { footer } : {}),
    theme,
    defaultTarget,
    ...(ipFilter ? { ipFilter } : {}),
    ...(internalAccess ? { internalAccess } : {}),
    sections,
  }
}

/**
 * Removes sections and items that the visitor is not allowed to see.
 * An empty allow list permits everyone; unknown visitor IPs only satisfy a
 * wildcard allow rule and never satisfy a CIDR allow rule.
 *
 * Sections and items marked `internal` additionally require the top-level
 * `internalAccess` rule to match. Passing `hasForwardedFor: false` bypasses
 * all IP based filtering, which keeps the dashboard fully visible when it is
 * accessed without an X-Forwarded-For header.
 */
export function filterDashboardConfig(
  config: DashboardConfig,
  visitorIp: string | null | undefined,
  options: { hasForwardedFor?: boolean } = {},
): DashboardConfig {
  if (options.hasForwardedFor === false) return config
  if (!isIpAllowed(visitorIp, config.ipFilter)) {
    return { ...config, sections: [] }
  }

  const internalAllowed = config.internalAccess
    ? isIpAllowed(visitorIp, config.internalAccess)
    : true

  const sections = config.sections
    .filter((section) => !section.internal || internalAllowed)
    .filter((section) => isIpAllowed(visitorIp, section.ipFilter))
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => (!item.internal || internalAllowed) && isIpAllowed(visitorIp, item.ipFilter),
      ),
    }))
    .filter((section) => section.items.length > 0)

  return { ...config, sections }
}
