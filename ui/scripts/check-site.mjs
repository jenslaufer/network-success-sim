// Post-build check of web/: every page indexable on its own (rules: src/lib/sitecheck.js).
// --strict: every sitemap URL must exist as a file (reports included), as before publishing.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { checkSite } from '../src/lib/sitecheck.js'
import { ORIGIN } from '../src/lib/site.js'

const web = new URL('../../web/', import.meta.url)
const strict = process.argv.includes('--strict')
const htmlPages = readdirSync(web, { recursive: true })
  .filter((f) => f.endsWith('index.html') && !f.startsWith('reports'))
  .map((f) => ({ path: `/${f.replace(/index\.html$/, '')}`, html: readFileSync(new URL(f, web), 'utf8') }))
const xml = readFileSync(new URL('sitemap.xml', web), 'utf8')
const errors = checkSite(htmlPages, xml)

const missing = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1].slice(ORIGIN.length))
  .filter((p) => !existsSync(new URL(`.${p}${p.endsWith('/') ? 'index.html' : ''}`, web)))
for (const p of missing) {
  if (strict) errors.push(`${p}: in the sitemap, missing in web/`)
  else console.warn(`warning: ${p} in the sitemap, missing in web/ (make report)`)
}
for (const name of ['robots.txt', 'CNAME', '404.html', 'og.png', '.nojekyll'])
  if (!existsSync(new URL(name, web))) errors.push(`${name}: missing in web/`)

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`site check: ${htmlPages.length} pages ok`)
