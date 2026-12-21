// `node record-film.mjs <lang>…` (compose service `film`, `make film`): records /<lang>/film/?record=1 from web/ at 1920×1080,
// lays each scene's mp3 at its start in the timeline, and writes film/virality.<lang>.mp4 (H.264 + AAC, 30 fps).
// Alignment: the film's clock starts at window.__filmStart, in the frame that first paints the stage. That frame is found in
// the video itself (dark title pixels where no other page has any), and everything before it is cut, so the MP4 starts at
// scene 1's first frame. The wall clock (before and after newPage, when recording starts) only brackets it as a check.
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
  const before = Date.now() // recording starts inside newPage: its second 0 lies between these two
  const page = await context.newPage()
  const after = Date.now()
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
  return { dir, video, timeline, total, bracket: [(start - after) / 1000, (start - before) / 1000], wall: (closed - before) / 1000 }
}

/** Video second of the first frame that shows the stage: the scene title's ink in its box (x 96–496, y 100–170 at 1920×1080). */
function stageAppears(video) {
  const log = execFileSync('ffmpeg', ['-v', 'error', '-t', '30', '-i', video, '-vf', 'crop=400:70:96:100,signalstats,metadata=print:key=lavfi.signalstats.YMIN:file=-', '-f', 'null', '-'], { maxBuffer: 64 << 20 }).toString()
  let time = null
  for (const line of log.split('\n')) {
    const t = /pts_time:([\d.]+)/.exec(line)
    if (t) time = Number(t[1])
    const y = /YMIN=(\d+)/.exec(line)
    if (y && Number(y[1]) < 100) return time
  }
  throw new Error(`${video}: the stage never appears in the first 30 s`)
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
    r.lead = stageAppears(r.video)
    const [lo, hi] = r.bracket
    const webm = probe(r.video)
    console.log(`${lang}: film ${r.total.toFixed(2)} s, lead-in ${r.lead.toFixed(3)} s (wall clock: ${lo.toFixed(3)}–${hi.toFixed(3)} s), webm ${webm.toFixed(2)} s for ${r.wall.toFixed(2)} s on the wall clock`)
    if (r.lead < lo - 0.1 || r.lead > hi + 0.1) console.warn(`${lang}: warning: the stage appears outside the wall-clock bracket`)
    const out = encode(lang, r)
    console.log(`${lang}: ${out} ${probe(out).toFixed(2)} s`)
    await rm(r.dir, { recursive: true })
  }
} finally {
  server.close()
}
