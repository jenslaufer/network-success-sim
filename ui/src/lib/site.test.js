import { expect, test } from 'vitest'
import { ORIGIN, clip, headTags, pageMeta, pageTitle, pages, sitemap } from './site.js'

const opts = { chapters: 2, models: ['ba'], metrics: ['degree'], langs: ['de', 'en'], kinds: ['random'] }
const story = (lang) => [
  { title: `${lang} one`, lead: `${lang} lead one`, takeaway: 'Do this.' },
  { title: `${lang} laws`, lead: `${lang} lead two`, takeaway: 'Do that.' },
]
const ctx = (lang) => ({
  ui: { title: `${lang} site`, structures: `${lang} structures`, exploreTitle: `${lang} explore`, exploreLead: `${lang} explore lead`, locale: lang === 'de' ? 'de-DE' : 'en-US' },
  texts: { spread: { title: `${lang} spreading`, lead: `${lang} lead`, seed_note: `${lang} seed note`, tap_hint: `${lang} tap` }, film: { title: `${lang} film`, lead: `${lang} film lead` }, story: story(lang), structures: [{ id: 'random', name: `${lang} chance`, lead: `${lang} kind lead`, takeaway: 'Compare.' }] },
})

test('pages: the root shows English chapter 1, every other page is its own canonical', () => {
  const ps = pages(opts)
  expect(ps.map((p) => p.path)).toEqual(['/', '/de/tour/1/', '/de/tour/2/', '/de/explore/', '/de/structures/random/', '/de/spreading/random/', '/de/film/', '/en/tour/1/', '/en/tour/2/', '/en/explore/', '/en/structures/random/', '/en/spreading/random/', '/en/film/'])
  expect(ps[0]).toEqual({ path: '/', canonical: '/en/tour/1/', lang: 'en', route: { mode: 'tour', chapter: 1 } })
  for (const p of ps.slice(1)) expect(p.canonical).toBe(p.path)
})

test('titles name the page, then the site', () => {
  expect(pageTitle(ctx('en').ui, ctx('en').texts, { mode: 'tour', chapter: 2 })).toBe('en laws · en site')
  expect(pageTitle(ctx('de').ui, ctx('de').texts, { mode: 'explore', model: 'ba', metric: 'degree' })).toBe('de explore · de site')
  expect(pageTitle(ctx('en').ui, ctx('en').texts, { mode: 'structures', kind: 'random' })).toBe('en chance – en structures · en site')
})

test('a structure page describes its kind', () => {
  const p = pages(opts).find((x) => x.path === '/de/structures/random/')
  expect(p.route).toEqual({ mode: 'structures', kind: 'random' })
  expect(pageMeta(p, ctx('de')).description).toBe('de kind lead Compare.')
})

test('the film page is titled and described by the film texts', () => {
  const p = pages(opts).find((x) => x.path === '/de/film/')
  expect(p.route).toEqual({ mode: 'film' })
  expect(pageTitle(ctx('de').ui, ctx('de').texts, p.route)).toBe('de film · de site')
  expect(pageMeta(p, ctx('de')).description).toBe('de film lead')
})

test('a spreading page is titled by kind and describes how to start', () => {
  expect(pageTitle(ctx('en').ui, ctx('en').texts, { mode: 'spreading', kind: 'random' })).toBe('en chance – en spreading · en site')
  const p = pages(opts).find((x) => x.path === '/de/spreading/random/')
  expect(p.route).toEqual({ mode: 'spreading', kind: 'random' })
  expect(pageMeta(p, ctx('de')).description).toBe('de chance. de lead')
})

test('meta: absolute canonical, alternates in both languages plus x-default', () => {
  const [root, de1] = pages(opts)
  const m = pageMeta(de1, ctx('de'))
  expect(m.lang).toBe('de')
  expect(m.canonical).toBe(`${ORIGIN}/de/tour/1/`)
  expect(m.description).toBe('de lead one Do this.')
  expect(m.alternates).toEqual([
    { hreflang: 'de', href: `${ORIGIN}/de/tour/1/` },
    { hreflang: 'en', href: `${ORIGIN}/en/tour/1/` },
    { hreflang: 'x-default', href: `${ORIGIN}/en/tour/1/` },
  ])
  expect(pageMeta(root, ctx('en')).canonical).toBe(`${ORIGIN}/en/tour/1/`)
})

test('descriptions stay under 160 characters and end on a whole word', () => {
  const long = 'word '.repeat(60).trim()
  const c = clip(long, 160)
  expect(c.length).toBeLessThanOrEqual(160)
  expect(c.endsWith('word…')).toBe(true)
  expect(clip('short text', 160)).toBe('short text')
})

test('head: canonical, hreflang, Open Graph and Twitter card, all escaped', () => {
  const m = { ...pageMeta(pages(opts)[7], ctx('en')), title: 'A "quoted" <title>' }
  const h = headTags(m, ctx('en').ui)
  expect(h).toContain('<title>A &quot;quoted&quot; &lt;title&gt;</title>')
  expect(h).toContain(`<link rel="canonical" href="${ORIGIN}/en/tour/1/">`)
  expect(h).toContain(`<link rel="alternate" hreflang="de" href="${ORIGIN}/de/tour/1/">`)
  expect(h).toContain(`<link rel="alternate" hreflang="x-default" href="${ORIGIN}/en/tour/1/">`)
  expect(h).toContain(`<meta property="og:image" content="${ORIGIN}/og.png">`)
  expect(h).toContain('<meta property="og:locale" content="en_US">')
  expect(h).toContain('<meta name="twitter:card" content="summary_large_image">')
  expect(h).toContain('<meta name="description" content="en lead one Do this.">')
})

test('sitemap: every canonical page and every report, absolute, never the root', () => {
  const xml = sitemap(['/en/tour/1/', '/reports/fitness.html'])
  expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/)
  expect(xml).toContain(`<loc>${ORIGIN}/en/tour/1/</loc>`)
  expect(xml).toContain(`<loc>${ORIGIN}/reports/fitness.html</loc>`)
  expect(xml.match(/<url>/g)).toHaveLength(2)
})
