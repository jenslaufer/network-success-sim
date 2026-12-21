// Every text in both languages must typeset: KaTeX errors show as red source on the page.
import { readFileSync } from 'node:fs'
import katex from 'katex'
import { beforeAll, expect, test } from 'vitest'
import { initSync } from './wasm/webcore.js'
import { LANGS, MODEL_IDS, UI, fill, loadMetrics, loadTexts, paragraphs, rich, richLine, siteHref, volume2Href } from './content.js'

let TEXTS
beforeAll(() => {
  initSync({ module: readFileSync(new URL('./wasm/webcore_bg.wasm', import.meta.url)) })
  TEXTS = loadTexts()
})

/** All strings below an object, e.g. every text of one language. */
const strings = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : [])

test('every formula typesets', () => {
  for (const lang of LANGS) {
    for (const s of strings(TEXTS[lang])) {
      for (const [i, tex] of s.split('$').entries()) {
        if (i % 2) expect(() => katex.renderToString(tex, { throwOnError: true }), `${lang}: ${tex}`).not.toThrow()
      }
    }
  }
})

test('a line that is only a formula is a display formula', () => {
  expect(richLine('$x^2$')).toContain('katex-display')
  expect(richLine('so $x^2$ here')).not.toContain('katex-display')
})

test('prose is escaped, TeX braces survive fill', () => {
  expect(richLine('a < b & c')).toBe('a &lt; b &amp; c')
  expect(fill('{m} and $\\frac{m}{2}$', { m: '3' })).toBe('3 and $\\frac{m}{2}$')
})

test('a number never breaks from its percent sign', () => {
  expect(fill('halten {p} % aller', { p: '27' })).toBe('halten 27\u00a0% aller')
  expect(fill('$a % b$', {})).toBe('$a % b$')
})

test('both languages have the same interface strings', () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v).map((s) => `${k}.${s}`) : [k]))
  expect(keys(UI.en).sort()).toEqual(keys(UI.de).sort())
  for (const m of MODEL_IDS) expect(UI.en.rules[m]).toBeTruthy()
})

test('five laws render with their model text', () => {
  for (const lang of LANGS) {
    const laws = TEXTS[lang].laws
    expect(laws).toHaveLength(5)
    for (const law of laws.slice(0, 3)) for (const m of MODEL_IDS) expect(paragraphs(law.here[m]).map(rich).join('')).not.toContain('katex-error')
  }
})

test('the tour: six chapters, same structure in both languages, lay texts without TeX', () => {
  const metrics = loadMetrics()
  const shape = (c) => ({ model: c.model, metric: c.metric, mark: c.mark, laws: c.laws })
  expect(TEXTS.en.story).toHaveLength(6)
  expect(TEXTS.en.story.map(shape)).toEqual(TEXTS.de.story.map(shape))
  for (const lang of LANGS) {
    const story = TEXTS[lang].story
    expect(story.at(-1).metric).toBeNull()
    for (const c of story) {
      expect(MODEL_IDS).toContain(c.model)
      if (c.metric) expect(metrics).toContain(c.metric)
      expect(['none', 'top5', 'hub']).toContain(c.mark)
      for (const s of [c.title, c.lead, c.takeaway]) expect(s, `${lang}: ${s}`).not.toContain('$')
      expect(c.source).toBeTruthy()
    }
  }
})

test('story texts typeset without KaTeX errors', () => {
  for (const lang of LANGS)
    for (const c of TEXTS[lang].story)
      for (const s of [c.title, c.lead, c.takeaway, c.source]) expect(paragraphs(s).map(rich).join('')).not.toContain('katex-error')
})

test('every question has a compare line and a takeaway per rule', () => {
  for (const lang of LANGS)
    for (const t of Object.values(TEXTS[lang].metrics)) {
      expect(t.everyday.compare).toMatch(/\{\w+\}/)
      for (const m of MODEL_IDS) expect(t.everyday.takeaway[m]).toBeTruthy()
    }
})

test('law cards have a short title, a takeaway and a source', () => {
  for (const lang of LANGS)
    for (const law of TEXTS[lang].laws) for (const k of ['short', 'takeaway', 'source']) expect(law[k]).toBeTruthy()
})

test('report links work from nested pages: relative text links resolve from the site root', () => {
  expect(siteHref('reports/en/fitness.html#x')).toBe('/reports/en/fitness.html#x')
  expect(siteHref('/reports/fitness.html')).toBe('/reports/fitness.html')
  expect(siteHref('https://example.org/')).toBe('https://example.org/')
  for (const lang of LANGS) expect(UI[lang].reportsHref).toMatch(/^\/reports\//)
})

test('the header links to volume 2 in the same language', () => {
  expect(volume2Href('de')).toBe('https://scaling.solytics.de/de/tour/1/')
  expect(volume2Href('en')).toBe('https://scaling.solytics.de/en/tour/1/')
  for (const lang of LANGS) expect(UI[lang].volume2).toMatch(/^(Band|Volume) 2: /)
})

test('film: UI strings and credit in both languages; texts with scenes and report anchors', () => {
  for (const lang of LANGS) {
    expect(UI[lang].film).toBe('Film')
    for (const k of ['transcript', 'voiceCredit', 'voiceLicence']) expect(UI[lang][k], `${lang}.${k}`).toBeTruthy()
    expect(UI[lang].voiceCredit).toMatch(/Thorsten.*CC0.*Alba.*CC BY 4\.0/)
    const f = TEXTS[lang].film
    expect(f.scenes.length).toBeGreaterThan(0)
    const hrefs = f.closing_links.map((l) => l.href).join(' ')
    for (const a of ['#kipppunkt', '#glueck', '#sender-oder-kette']) expect(hrefs).toContain(a)
  }
  expect(TEXTS.de.film.scenes.map((s) => s.id)).toEqual(TEXTS.en.film.scenes.map((s) => s.id))
})
