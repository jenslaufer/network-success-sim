// The prerendered pages carry the chapter's real text, so crawlers and readers without JS see it.
import { readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'
import { Sim, initSync } from '../wasm/webcore.js'
import { LANGS, LEGAL, MODEL_IDS, UI, escape, fill, loadMetrics, loadTexts, paragraphs, rich } from '../content.js'
import { buildSite, pageBody, renderPage, siteFacts } from './prerender.js'
import { ORIGIN, pages, reportPaths } from './site.js'
import { checkSite } from './sitecheck.js'

const TEMPLATE = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
let TEXTS, METRICS, FACTS, OPTS
beforeAll(() => {
  initSync({ module: readFileSync(new URL('../wasm/webcore_bg.wasm', import.meta.url)) })
  TEXTS = loadTexts()
  METRICS = loadMetrics()
  FACTS = siteFacts(Sim, METRICS)
  OPTS = { chapters: TEXTS.en.story.length, models: MODEL_IDS, metrics: METRICS, langs: LANGS }
})
const body = (path) => {
  const p = pages(OPTS).find((x) => x.path === path)
  return pageBody(p, { texts: TEXTS, facts: FACTS, metrics: METRICS })
}

test('one fixed-seed run per model: the same numbers every build', () => {
  expect(siteFacts(Sim, METRICS)).toEqual(FACTS)
  for (const l of LANGS) for (const m of MODEL_IDS) expect(Number.parseFloat(FACTS[l][m].degree.top5.replace(',', '.'))).toBeGreaterThan(5)
})

test('a chapter page: number, title, lead, headline with its number, both paragraphs, takeaway, source', () => {
  for (const lang of LANGS) {
    const c = TEXTS[lang].story[0]
    const e = TEXTS[lang].metrics[c.metric].everyday
    const facts = FACTS[lang][c.model][c.metric]
    const html = body(`/${lang}/tour/1/`)
    expect(html).toContain(`<h1`)
    expect(html).toContain(escape(c.title))
    expect(html).toContain(escape(c.lead))
    expect(html).toContain(escape(fill(e.headline, facts)))
    const ps = paragraphs(fill(e[c.model], facts))
    expect(ps).toHaveLength(2)
    for (const p of ps) expect(html).toContain(rich(p))
    expect(html).toContain(escape(c.takeaway))
    expect(html).toContain(escape(c.source))
    expect(html).not.toMatch(/\{\w+\}/)
  }
})

test('chapter pages link to their neighbours, the other language and the laws they show', () => {
  const html = body('/en/tour/3/')
  expect(html).toContain('href="/en/tour/2/"')
  expect(html).toContain('href="/en/tour/4/"')
  expect(html).toContain('href="/de/tour/3/" hreflang="de" lang="de"')
  expect(html).toContain('href="/en/tour/6/#law-2"')
  expect(body('/en/tour/6/')).toContain('href="/en/explore/"')
})

test('the laws chapter lists the five laws with short title, takeaway and source', () => {
  for (const lang of LANGS) {
    const html = body(`/${lang}/tour/6/`)
    TEXTS[lang].laws.forEach((law, i) => {
      expect(html).toContain(`id="law-${i + 1}"`)
      for (const s of [law.short, law.takeaway, law.source]) expect(html).toContain(escape(s))
    })
    expect(html).toContain(`href="${UI[lang].reportsHref}"`)
  }
})

test('the explore page names the three rules and the six questions', () => {
  for (const lang of LANGS) {
    const html = body(`/${lang}/explore/`)
    for (const m of MODEL_IDS) expect(html).toContain(escape(UI[lang].rules[m]))
    for (const id of METRICS) expect(html).toContain(escape(TEXTS[lang].metrics[id].everyday.question))
    expect(html).toContain(`href="/${lang}/explore/#ba/distance"`)
  }
})

test('every page links imprint and privacy policy in its footer', () => {
  for (const p of pages(OPTS)) {
    const html = body(p.path)
    const footer = html.slice(html.indexOf('<footer'))
    const ui = UI[p.lang]
    expect(footer).toContain(`href="${LEGAL.imprint}"`)
    expect(footer).toContain(`>${ui.imprint}</a>`)
    expect(footer).toContain(`href="${LEGAL.privacy}"`)
    expect(footer).toContain(`>${ui.privacy}</a>`)
  }
})

test('renderPage fills language, head and the mount element of the built template', () => {
  const html = renderPage(TEMPLATE, { lang: 'en', head: '<title>T</title>', body: '<p>hello</p>' })
  expect(html).toContain('<html lang="en">')
  expect(html).toContain('<title>T</title>')
  expect(html).not.toContain('Warum wenige so viel bekommen')
  expect(html).toContain('<div id="app"><p>hello</p></div>')
  expect(() => renderPage(html, { lang: 'en', head: '', body: '' })).toThrow(/mount/)
})

test('the built site: one page per URL plus sitemap, and it passes the post-build check', () => {
  const files = buildSite({ template: TEMPLATE, texts: TEXTS, facts: FACTS, metrics: METRICS })
  const names = files.map((f) => f.file)
  expect(names).toContain('index.html')
  expect(names).toContain('en/tour/6/index.html')
  expect(names).toContain('de/explore/index.html')
  expect(names).toContain('sitemap.xml')
  expect(names).toHaveLength(1 + 2 * 7 + 1)
  const xml = files.find((f) => f.file === 'sitemap.xml').content
  for (const r of reportPaths()) expect(xml).toContain(`<loc>${ORIGIN}${r}</loc>`)
  const site = files.filter((f) => f.file.endsWith('.html')).map((f) => ({ path: `/${f.file.replace(/index\.html$/, '')}`, html: f.content }))
  expect(checkSite(site, xml)).toEqual([])
  const root = site.find((p) => p.path === '/').html
  expect(root).toContain('<html lang="en">')
  expect(root).toContain(`<link rel="canonical" href="${ORIGIN}/en/tour/1/">`)
})
