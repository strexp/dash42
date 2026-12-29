export type ThemePreference = 'light' | 'dark' | 'system'

export type LinkTarget = 'newtab' | 'sametab' | 'clipboard'

export type DefaultLinkTarget = Exclude<LinkTarget, 'clipboard'>

export type VisitorSource = 'x-forwarded-for' | 'x-real-ip' | 'socket' | 'unavailable'

export interface IpFilter {
  allow?: string[]
  deny?: string[]
}

export interface DashboardItem {
  id: string
  title: string
  description?: string
  icon?: string
  url?: string
  target?: LinkTarget
  copy?: string
  ipFilter?: IpFilter
  internal?: boolean
}

export interface DashboardSection {
  id: string
  title: string
  description?: string
  icon?: string
  color?: string
  collapsed?: boolean
  items: DashboardItem[]
  ipFilter?: IpFilter
  internal?: boolean
}

export interface DashboardConfig {
  version: 1
  title: string
  description?: string
  icon?: string
  footer?: string
  theme: ThemePreference
  defaultTarget: DefaultLinkTarget
  ipFilter?: IpFilter
  internalAccess?: IpFilter
  sections: DashboardSection[]
}

export interface VisitorInfo {
  ip: string | null
  source: VisitorSource
  trustedProxy: boolean
  hasForwardedFor: boolean
}
