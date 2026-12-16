import { setResponseHeader, setResponseStatus } from 'h3'

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')

  const runtime = useRuntimeConfig(event)
  const rawSiteUrl = typeof runtime.public.siteUrl === 'string' ? runtime.public.siteUrl.trim() : ''
  const siteUrl = rawSiteUrl.replace(/\/+$/, '')

  if (!siteUrl) {
    setResponseStatus(event, 404)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<error>NUXT_PUBLIC_SITE_URL is not configured.</error>\n'
  }

  const lastModified = new Date().toISOString().slice(0, 10)
  const location = escapeXml(`${siteUrl}/`)
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${location}</loc>
    <lastmod>${lastModified}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`
})
