// Post-build check: every page can be indexed on its own. Pure; scripts/check-site.mjs reads web/.
import { ORIGIN } from './site.js'

export const MIN_TEXT = 300

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }

/** Text a reader without JavaScript sees inside the mount element. */
export function visibleText(html) {
  const clean = html.replace(/<(script|style|annotation)\b[\s\S]*?<\/\1>/g, '')
  const start = clean.indexOf('<div id="app">')
  if (start < 0) return ''
  const inner = clean.slice(start + '<div id="app">'.length, clean.lastIndexOf('</div>'))
  return inner
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e])
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim()
}

const attr = (html, re) => re.exec(html)?.[1] ?? null

/** `pages`: [{path, html}]; returns one message per problem, empty when the site is sound. */
export function checkSite(pages, sitemapXml, origin = ORIGIN) {
  const errors = []
  const listed = new Set([...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]))
  const paths = new Set(pages.map((p) => origin + p.path))
  const titles = new Map()
  for (const { path, html } of pages) {
    const title = attr(html, /<title>([^<]*)<\/title>/)
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)">/)
    const n = visibleText(html).length
    if (!title) errors.push(`${path}: no title`)
    if (n < MIN_TEXT) errors.push(`${path}: ${n} characters of visible text (min ${MIN_TEXT})`)
    for (const l of ['de', 'en', 'x-default'])
      if (!html.includes(`<link rel="alternate" hreflang="${l}" href="${origin}/`)) errors.push(`${path}: no hreflang ${l}`)
    if (!canonical) {
      errors.push(`${path}: no canonical`)
      continue
    }
    if (canonical !== origin + path) {
      if (!paths.has(canonical)) errors.push(`${path}: canonical ${canonical} is no page of the site`)
      continue
    }
    if (titles.has(title)) errors.push(`${path}: title "${title}" also on ${titles.get(title)}`)
    else titles.set(title, path)
    if (!listed.has(canonical)) errors.push(`${path}: not in the sitemap`)
  }
  return errors
}
