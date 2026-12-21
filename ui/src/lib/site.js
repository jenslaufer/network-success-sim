// What search engines and link previews read: pages, titles, descriptions, canonical and
// hreflang links, sitemap. Shared by the prerender (Node) and the app (document.title).
import { escape } from '../content.js'
import { pagePaths } from './route.js'

export const ORIGIN = 'https://network.solytics.de'
export const REPORTS = ['ba_powerlaw', 'network_metrics', 'fitness', 'robustness', 'spread']
/** German reports live in /reports/, English ones in /reports/en/. */
export const reportPaths = () => REPORTS.flatMap((r) => [`/reports/${r}.html`, `/reports/en/${r}.html`])

const routeOf = (path) => {
  const [, , mode, n] = path.split('/')
  if (mode === 'tour') return { mode, chapter: Number(n) }
  if (mode === 'film') return { mode }
  if (mode === 'structures' || mode === 'spreading') return { mode, kind: n }
  return { mode: 'explore', model: null, metric: null }
}
const kindOf = (texts, route) => texts.structures.find((k) => k.id === route.kind)
const page = (path) => ({ path, canonical: path, lang: path.split('/')[1], route: routeOf(path) })

/** Every page to write. The root shows English chapter 1 and points to it as canonical. */
export function pages(opts) {
  const own = pagePaths(opts).map(page)
  return [{ ...page('/en/tour/1/'), path: '/' }, ...own]
}

export function pageTitle(ui, texts, route) {
  if (route.mode === 'structures') return `${kindOf(texts, route).name} – ${ui.structures} · ${ui.title}`
  if (route.mode === 'film') return `${texts.film.title} · ${ui.title}`
  if (route.mode === 'spreading') return `${kindOf(texts, route).name} – ${texts.spread.title} · ${ui.title}`
  return `${route.mode === 'tour' ? texts.story[route.chapter - 1].title : ui.exploreTitle} · ${ui.title}`
}

/** At most `max` characters, cut after a whole word. */
export function clip(s, max) {
  if (s.length <= max) return s
  return `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

const swapLang = (path, lang) => path.replace(/^\/\w+\//, `/${lang}/`)

/** `ctx`: {ui, texts} of the page's language. */
export function pageMeta(p, { ui, texts }) {
  const c = p.route.mode === 'tour' ? texts.story[p.route.chapter - 1] : p.route.mode === 'structures' && kindOf(texts, p.route)
  const spreading = p.route.mode === 'spreading' && `${kindOf(texts, p.route).name}. ${texts.spread.lead}`
  const film = p.route.mode === 'film' && texts.film.lead
  return {
    lang: p.lang,
    title: pageTitle(ui, texts, p.route),
    description: clip(c ? `${c.lead} ${c.takeaway}` : spreading || film || ui.exploreLead, 160),
    canonical: ORIGIN + p.canonical,
    alternates: [
      ...['de', 'en'].map((l) => ({ hreflang: l, href: ORIGIN + swapLang(p.canonical, l) })),
      { hreflang: 'x-default', href: ORIGIN + swapLang(p.canonical, 'en') },
    ],
  }
}

/** The <head> lines that replace the template's <title>. */
export function headTags(m, ui) {
  const a = (s) => escape(s)
  const locale = (l) => (l === 'de' ? 'de_DE' : 'en_US')
  return [
    `<title>${a(m.title)}</title>`,
    `<meta name="description" content="${a(m.description)}">`,
    `<link rel="canonical" href="${m.canonical}">`,
    ...m.alternates.map((x) => `<link rel="alternate" hreflang="${x.hreflang}" href="${x.href}">`),
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${a(ui.title)}">`,
    `<meta property="og:title" content="${a(m.title)}">`,
    `<meta property="og:description" content="${a(m.description)}">`,
    `<meta property="og:url" content="${m.canonical}">`,
    `<meta property="og:locale" content="${locale(m.lang)}">`,
    `<meta property="og:locale:alternate" content="${locale(m.lang === 'de' ? 'en' : 'de')}">`,
    `<meta property="og:image" content="${ORIGIN}/og.png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join('\n    ')
}

export function sitemap(paths) {
  const urls = paths.map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
