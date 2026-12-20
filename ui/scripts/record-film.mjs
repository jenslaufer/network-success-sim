// `node record-film.mjs <lang>…` (compose service `film`, `make film`): records /<lang>/film/?record=1 from web/ at 1920×1080,
// lays each scene's mp3 at its start in the timeline, and writes film/virality.<lang>.mp4 (H.264 + AAC, 30 fps).
// Alignment: the video starts when the page opens; the film's clock starts at window.__filmStart. Both are read on the
// wall clock, and the difference is cut from the front, so the MP4 starts at scene 1's first frame.
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { serve } from './serve.mjs'

// Playwright is installed globally in the film image only (NODE_PATH), never in package.json
const { chromium } = createRequire(import.meta.url)('playwright')

const ROOT = resolve(import.meta.dirname, '../..')
const WEB = join(ROOT, 'web')
const OUT = join(ROOT, 'film')
const W = 1920
const H = 1080

async function record(lang, base) {
  const dir = await mkdtemp(join(tmpdir(), 'film-'))
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } })
  const page = await context.newPage()
  const opened = Date.now() // the video's second 0, on the wall clock
  page.on('pageerror', (e) => console.error(`page error: ${e.message}`))
  await page.goto(`${base}/${lang}/film/?record=1`)
  await page.waitForFunction(() => window.__filmStart !== undefined && window.__filmTimeline)
  const { timeline, start } = await page.evaluate(() => ({ timeline: window.__filmTimeline, start: performance.timeOrigin + window.__filmStart }))
  const total = timeline.at(-1).end
  await page.waitForSelector('[data-film-stage][data-film-done="1"]', { state: 'attached', timeout: (total + 30) * 1000 })
  const closed = Date.now()
  await context.close()
  const video = await page.video().path()
  await browser.close()
  return { dir, video, timeline, total, lead: (start - opened) / 1000, wall: (closed - opened) / 1000 }
}

const probe = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString())

function encode(lang, { video, timeline, total, lead }) {
  const audio = timeline.flatMap(({ id }) => ['-i', join(WEB, 'film/audio', lang, `${id}.mp3`)])
  const delays = timeline.map(({ start }, i) => `[${i + 1}:a]adelay=${Math.round(start * 1000)}:all=1[a${i}]`)
  const mix = `${timeline.map((_, i) => `[a${i}]`).join('')}amix=inputs=${timeline.length}:normalize=0:duration=longest[a]`
  const out = join(OUT, `virality.${lang}.mp4`)
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-ss', lead.toFixed(3), '-i', video, ...audio,
    '-filter_complex', [...delays, mix].join(';'),
    '-map', '0:v', '-map', '[a]', '-t', total.toFixed(3),
    '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out,
  ], { stdio: 'inherit' })
  return out
}

const langs = process.argv.slice(2)
if (!langs.length) throw new Error('usage: record-film.mjs <lang>…')
await readFile(join(WEB, 'film/audio/durations.json')).catch(() => {
  throw new Error('web/film/audio/durations.json missing: run make voice and make web')
})
const server = await serve(WEB)
const base = `http://127.0.0.1:${server.address().port}`
try {
  for (const lang of langs) {
    const r = await record(lang, base)
    const webm = probe(r.video)
    console.log(`${lang}: film ${r.total.toFixed(2)} s, lead-in ${r.lead.toFixed(3)} s, webm ${webm.toFixed(2)} s for ${r.wall.toFixed(2)} s on the wall clock`)
    const out = encode(lang, r)
    console.log(`${lang}: ${out} ${probe(out).toFixed(2)} s`)
    await rm(r.dir, { recursive: true })
  }
} finally {
  server.close()
}
