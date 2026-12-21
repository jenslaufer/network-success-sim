// The film's clock, audio and seek. The clock leads (performance.now(), paused while the tab is hidden);
// each scene's audio follows it: on every scene change and control, and about once a second while playing
// (a buffering mp3 is put back on the clock if it is more than 0.3 s off). Muted, the film runs on the same timings.
import { computed, onScopeDispose, ref } from 'vue'
import { sceneAt, timeline } from '../lib/film.js'

/** Seconds a run shows only its start before the first round. */
const LEAD = 1.5
/** Within this many seconds of a scene's start, ← goes to the previous scene instead of restarting. */
const RESTART = 2
/** Milliseconds between drift checks while playing. */
const SYNC_MS = 1000
/** Seconds the audio may be off the clock before it is moved. */
const DRIFT = 0.3

/** Start second of each caption (narration entries, then the insight), sharing `duration` by text length. */
function captionStarts(scene, duration) {
  const lens = [...scene.narration, scene.insight].map((s) => s.length)
  const total = lens.reduce((a, b) => a + b, 0)
  let acc = 0
  return lens.map((l) => ((acc += l), (duration * (acc - l)) / total))
}

/** Index of the caption at `offset`: 0..narration.length - 1 for narration, narration.length for the insight. */
export function captionAt(scene, duration, offset) {
  return captionStarts(scene, duration).findLastIndex((s) => s <= offset)
}

/** Seconds into the scene's run: the run starts with the first caption that is not a reality card (`reality`: caption indices). */
export function runOffset(scene, duration, offset, reality) {
  const first = captionStarts(scene, duration).find((_, i) => !reality.includes(i)) ?? 0
  return Math.max(offset - first, 0)
}

/** Seconds the run is on screen: from its start to the next study caption, else to the scene's end. */
export function runWindow(scene, duration, reality) {
  const starts = captionStarts(scene, duration)
  const from = starts.findIndex((_, i) => !reality.includes(i))
  const until = reality.find((i) => i > from)
  return (until === undefined ? duration : starts[until]) - starts[Math.max(from, 0)]
}

/** Round on screen `seconds` into a run of `last` rounds: the start alone for LEAD s, then ≤ 0.6 s a round, all in half of `window`. */
export function roundAt(seconds, last, window) {
  if (last <= 0) return 0
  const per = Math.min(0.6, window / 2 / last)
  return Math.min(Math.max(Math.floor((seconds - LEAD) / per), 0), last)
}

/**
 * `scenes` from film_texts, `durations` {id: seconds}, `src(id)` the scene's audio URL, `audio(src)` makes an element.
 * Returns the clock `t`, the scene `index` and `offset`, flags, and the controls.
 */
export function useFilm({ scenes, durations, src, audio = (s) => new Audio(s), pause = 1.2 }) {
  const tl = timeline(scenes, durations, pause)
  const total = tl.at(-1).end
  const t = ref(0)
  const started = ref(false)
  const playing = ref(false)
  const muted = ref(false)
  const done = ref(false)
  const pos = computed(() => sceneAt(tl, t.value))
  const index = computed(() => pos.value.index)
  const offset = computed(() => pos.value.offset)

  let el = null
  let elIndex = -1
  let last = null
  let frame = null
  let synced = 0 // performance.now() of the last follow()

  /** Audio follows the clock: the scene's element, at its offset, playing only while the clock runs inside the scene. */
  function follow() {
    synced = performance.now()
    const { index: i, offset: o } = pos.value
    if (i !== elIndex) {
      el?.pause()
      el = audio(src(scenes[i].id))
      el.currentTime = o
      elIndex = i
    }
    el.muted = muted.value
    const speaking = playing.value && !document.hidden && t.value < tl[i].end
    if (!speaking) return el.pause()
    if (Math.abs(el.currentTime - o) > DRIFT) el.currentTime = o
    // a refused play() only costs the sound; the clock goes on
    el.play()?.catch?.(() => {})
  }

  function tick() {
    const now = performance.now()
    if (playing.value && !document.hidden && last !== null) t.value = Math.min(t.value + (now - last) / 1000, total)
    last = document.hidden ? null : now
    if (t.value >= total && playing.value) {
      playing.value = false
      done.value = true
      follow()
    }
    if (pos.value.index !== elIndex || (playing.value && now - synced >= SYNC_MS)) follow()
    frame = requestAnimationFrame(tick)
  }

  function start({ muted: m = false } = {}) {
    started.value = true
    muted.value = m
    play()
    // the clock runs from here; the recorder places the audio by this instant
    last = globalThis.__filmStart = performance.now()
    frame ??= requestAnimationFrame(tick)
  }
  function play() {
    if (done.value) return seek(0)
    playing.value = true
    last = null
    follow()
  }
  function stop() {
    playing.value = false
    follow()
  }
  const toggle = () => (playing.value ? stop() : play())

  /** Scene `i` from its first second, with fresh audio; plays if the film was playing or had ended. */
  function seek(i) {
    const j = Math.min(Math.max(i, 0), tl.length - 1)
    if (done.value) playing.value = true
    done.value = false
    t.value = tl[j].start
    last = null
    el?.pause()
    elIndex = -1
    follow()
  }
  const back = () => seek(offset.value > RESTART ? index.value : index.value - 1)
  const skip = () => (index.value < tl.length - 1 ? seek(index.value + 1) : (t.value = total))
  function toggleMute() {
    muted.value = !muted.value
    if (el) el.muted = muted.value
  }

  function onVisible() {
    last = null
    if (el) follow()
  }
  document.addEventListener('visibilitychange', onVisible)
  onScopeDispose(() => {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', onVisible)
    el?.pause()
  })

  return { tl, total, t, index, offset, started, playing, muted, done, start, play, toggle, seek, back, skip, toggleMute }
}
