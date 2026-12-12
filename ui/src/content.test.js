// Every text in both languages must typeset: KaTeX errors show as red source on the page.
import { readFileSync } from 'node:fs'
import katex from 'katex'
import { beforeAll, expect, test } from 'vitest'
import { initSync } from './wasm/webcore.js'
import { LANGS, MODEL_IDS, UI, fill, loadTexts, paragraphs, rich, richLine } from './content.js'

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

test('both languages have the same interface strings', () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v).map((s) => `${k}.${s}`) : [k]))
  expect(keys(UI.en).sort()).toEqual(keys(UI.de).sort())
  for (const m of MODEL_IDS) expect(UI.en.models[m].label).toBeTruthy()
})

test('five laws render with their model text', () => {
  for (const lang of LANGS) {
    const laws = TEXTS[lang].laws
    expect(laws).toHaveLength(5)
    for (const law of laws.slice(0, 3)) for (const m of MODEL_IDS) expect(paragraphs(law.here[m]).map(rich).join('')).not.toContain('katex-error')
  }
})
