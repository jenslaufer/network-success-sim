// The live film page shows the same transcript as the prerendered one: readers who would rather read keep the text and the study links.
import { readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { initSync } from '../wasm/webcore.js'
import { LANGS, UI, escape, loadTexts } from '../content.js'
import { filmTranscript } from '../lib/transcript.js'
import FilmTranscript from './FilmTranscript.vue'

let TEXTS
beforeAll(() => {
  initSync({ module: readFileSync(new URL('../wasm/webcore_bg.wasm', import.meta.url)) })
  TEXTS = loadTexts()
})

test('filmTranscript: every scene title, narration line, insight and study link by DOI', () => {
  for (const lang of LANGS) {
    const html = filmTranscript(TEXTS[lang].film, UI[lang])
    expect(html).toContain(escape(UI[lang].transcript))
    for (const s of TEXTS[lang].film.scenes) {
      expect(html).toContain(`id="scene-${s.id}"`)
      for (const x of [s.title, ...s.narration, s.insight]) expect(html).toContain(escape(x))
      for (const r of s.reality) expect(html).toContain(`href="https://doi.org/${r.doi}"`)
    }
  }
})

test('the app renders the prerendered transcript markup', async () => {
  for (const lang of LANGS) {
    const html = await renderToString(createSSRApp(FilmTranscript, { film: TEXTS[lang].film, ui: UI[lang] }))
    expect(html).toContain(filmTranscript(TEXTS[lang].film, UI[lang]))
  }
})

test('App.vue shows the transcript on the film page', () => {
  const app = readFileSync(new URL('../App.vue', import.meta.url), 'utf8')
  expect(app).toMatch(/<FilmTranscript :film="texts\.film" :ui="ui"/)
})
