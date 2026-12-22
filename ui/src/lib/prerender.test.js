// The prerendered pages carry the chapter's real text, so crawlers and readers without JS see it.
import { readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'
import { Sim, initSync, structure } from '../wasm/webcore.js'
import { LANGS, LEGAL, MODEL_IDS, SOURCE, UI, escape, fill, loadKinds, loadMetrics, loadTexts, paragraphs, rich } from '../content.js'
import { buildSite, pageBody, renderPage, siteFacts, structureFacts } from './prerender.js'
import { tableRows } from './structures.js'
import { filmTranscript } from './transcript.js'
import { ORIGIN, pages, reportPaths } from './site.js'
import { checkSite } from './sitecheck.js'

const TEMPLATE = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
let TEXTS, METRICS, FACTS, OPTS, KINDS, STRUCT
beforeAll(() => {
  initSync({ module: readFileSync(new URL('../wasm/webcore_bg.wasm', import.meta.url)) })
  TEXTS = loadTexts()
  METRICS = loadMetrics()
  FACTS = siteFacts(Sim, METRICS)
  KINDS = loadKinds()
  STRUCT = structureFacts(structure, KINDS)
  OPTS = { chapters: TEXTS.en.story.length, models: MODEL_IDS, metrics: METRICS, langs: LANGS, kinds: KINDS }
})
const body = (path) => {
  const p = pages(OPTS).find((x) => x.path === path)
  return pageBody(p, { texts: TEXTS, facts: FACTS, metrics: METRICS, structures: STRUCT })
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

test('a structure page: its texts, the table of all four kinds, links to the other kinds', () => {
  for (const lang of LANGS) {
    const k = TEXTS[lang].structures[1]
    const html = body(`/${lang}/structures/${k.id}/`)
    for (const f of ['name', 'science', 'lead', 'how', 'numbers', 'where', 'takeaway', 'source']) expect(html, f).toContain(escape(k[f]))
    for (const other of TEXTS[lang].structures) {
      expect(html).toContain(escape(other.name))
      expect(html).toContain(`href="/${lang}/structures/${other.id}/"`)
    }
    for (const r of tableRows(UI[lang], STRUCT, KINDS)) {
      expect(html).toContain(escape(r.label))
      for (const v of r.values) expect(html).toContain(v)
    }
    expect(html).toContain(`aria-current="page"`)
  }
  expect(STRUCT.hierarchical.max_degree).toBe(340)
})

test('a spreading page names its controls, the seed note, lead, takeaway, source and its report', () => {
  for (const lang of LANGS) {
    const s = TEXTS[lang].spread
    const html = body(`/${lang}/spreading/scale-free/`)
    for (const x of [s.title, s.lead, s.takeaway, s.source, s.p_label, s.theta_label, s.d_label, s.reach_label, s.seed_note, s.tap_hint, s.film_link, ...s.theta_help, ...Object.values(s.roles)]) expect(html).toContain(escape(x))
    for (const k of KINDS) expect(html).toContain(`href="/${lang}/spreading/${k}/"`)
    expect(html).toContain('aria-current="page"')
    expect(html).not.toContain('<dt') // no term without a description
    expect(html).toContain(`href="/${s.report_link}"`)
    expect(html).not.toMatch(/\{\w+\}/)
  }
  expect(body('/en/tour/1/')).toContain('href="/en/spreading/random/"')
})

test('every page links the film from its header; the film page holds every scene, its sources by DOI and the voice credit', () => {
  for (const p of pages(OPTS)) expect(body(p.path), p.path).toContain(`href="/${p.lang}/film/"`)
  for (const lang of LANGS) {
    const f = TEXTS[lang].film
    const html = body(`/${lang}/film/`)
    expect(html).toContain(filmTranscript(f, UI[lang])) // the same markup as in the app
    expect(html).not.toContain('id="film"') // nothing mounts into the page; the app replaces #app
    expect(html).toContain(escape(f.title))
    expect(html).toContain(escape(f.lead))
    for (const s of f.scenes) {
      for (const x of [s.title, ...s.narration, s.insight]) expect(html).toContain(escape(x))
      for (const r of s.reality) {
        expect(html).toContain(`href="https://doi.org/${r.doi}"`)
        expect(html).toContain(escape(r.source))
      }
    }
    for (const l of f.closing_links) expect(html).toContain(`href="/${l.href}"`)
    expect(html).toContain(escape(UI[lang].voiceCredit))
    expect(html).toContain('Thorsten')
    expect(html).toContain('Alba')
    expect(html).toContain('href="https://creativecommons.org/licenses/by/4.0/"')
    expect(html).not.toMatch(/\{\w+\}/)
  }
})

test('every page links the structures from its header', () => {
  expect(body('/en/tour/1/')).toContain('href="/en/structures/random/"')
})

test('every page links volume 2 in its language from the header', () => {
  expect(body('/de/tour/1/')).toContain('href="https://scaling.solytics.de/de/tour/1/"')
  expect(body('/en/explore/')).toContain('href="https://scaling.solytics.de/en/tour/1/"')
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

// Open source: the code, the licences of what the site bundles, and no claimed endorsement.
test('every page footer links the source code and third-party licences and says the project is independent', () => {
  for (const p of pages(OPTS)) {
    const html = body(p.path)
    const footer = html.slice(html.indexOf('<footer'))
    const ui = UI[p.lang]
    expect(footer).toContain(`href="${SOURCE.code}"`)
    expect(footer).toContain(`>${escape(ui.sourceCode)}</a>`)
    expect(footer).toContain(`href="${SOURCE.licences}"`)
    expect(footer).toContain(`>${escape(ui.thirdParty)}</a>`)
    expect(footer).toContain(escape(ui.independent))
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
  const files = buildSite({ template: TEMPLATE, texts: TEXTS, facts: FACTS, metrics: METRICS, structures: STRUCT, kinds: KINDS })
  const names = files.map((f) => f.file)
  expect(names).toContain('index.html')
  expect(names).toContain('en/tour/6/index.html')
  expect(names).toContain('de/explore/index.html')
  expect(names).toContain('sitemap.xml')
  expect(names).toContain('de/structures/hierarchical/index.html')
  expect(names).toContain('en/spreading/scale-free/index.html')
  expect(names).toContain('de/film/index.html')
  expect(names).toHaveLength(1 + 2 * (7 + 4 + 4 + 1) + 1)
  const xml = files.find((f) => f.file === 'sitemap.xml').content
  for (const r of reportPaths()) expect(xml).toContain(`<loc>${ORIGIN}${r}</loc>`)
  expect(reportPaths()).toContain('/reports/en/spread.html')
  const site = files.filter((f) => f.file.endsWith('.html')).map((f) => ({ path: `/${f.file.replace(/index\.html$/, '')}`, html: f.content }))
  expect(checkSite(site, xml)).toEqual([])
  const root = site.find((p) => p.path === '/').html
  expect(root).toContain('<html lang="en">')
  expect(root).toContain(`<link rel="canonical" href="${ORIGIN}/en/tour/1/">`)
})
