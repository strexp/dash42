import { setResponseHeader } from 'h3'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')

  const runtime = useRuntimeConfig(event)
  const rawSiteUrl = typeof runtime.public.siteUrl === 'string' ? runtime.public.siteUrl.trim() : ''
  const siteUrl = rawSiteUrl.replace(/\/+$/, '')

  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/', '']
  if (siteUrl) lines.push(`Sitemap: ${siteUrl}/sitemap.xml`)
  return `${lines.join('\n').trimEnd()}\n`
})
