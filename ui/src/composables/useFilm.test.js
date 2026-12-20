import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { effectScope } from 'vue'
import { captionAt, runOffset, runWindow, roundAt, useFilm } from './useFilm.js'

const scenes = [
  { id: 'a', narration: ['one', 'two'], insight: 'xx' },
  { id: 'b', narration: ['three'], insight: 'yy' },
  { id: 'c', narration: ['four'], insight: 'zz' },
]
const durations = { a: 10, b: 20, c: 5 }

// an audio element that records what the player asks of it
const made = []
function fakeAudio(src) {
  const a = { src, currentTime: 0, muted: false, paused: true, plays: 0, pauses: 0 }
  a.play = () => ((a.paused = false), a.plays++, Promise.resolve())
  a.pause = () => ((a.paused = true), a.pauses++)
  made.push(a)
  return a
}

let frames, clock, doc, scope, film
const tick = (ms) => {
  clock = ms
  const cb = frames.pop()
  frames = []
  cb?.(ms)
}
beforeEach(() => {
  made.length = 0
  frames = []
  clock = 0
  doc = { hidden: false, listeners: {}, addEventListener: (k, f) => (doc.listeners[k] = f), removeEventListener: (k) => delete doc.listeners[k] }
  vi.stubGlobal('document', doc)
  vi.stubGlobal('performance', { now: () => clock })
  vi.stubGlobal('requestAnimationFrame', (cb) => frames.push(cb))
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  scope = effectScope()
  film = scope.run(() => useFilm({ scenes, durations, src: (id) => `/audio/${id}.mp3`, audio: fakeAudio, pause: 1 }))
})
afterEach(() => {
  scope.stop()
  vi.unstubAllGlobals()
})

test('start plays scene 1 from 0 and the clock follows performance.now() from the start call', () => {
  film.start()
  expect(made.map((a) => a.src)).toEqual(['/audio/a.mp3'])
  expect(made[0].paused).toBe(false)
  tick(1000)
  expect(film.t.value).toBeCloseTo(1)
  tick(3500)
  expect(film.t.value).toBeCloseTo(3.5)
})

test('seek(i) pauses the current audio and starts scene i at 0', () => {
  film.start()
  tick(0)
  tick(4000)
  film.seek(2)
  expect(made[0].paused).toBe(true)
  expect(made.at(-1).src).toBe('/audio/c.mp3')
  expect(made.at(-1).currentTime).toBe(0)
  expect(made.at(-1).paused).toBe(false)
  expect(film.t.value).toBe(32)
  expect(film.index.value).toBe(2)
  expect(film.offset.value).toBe(0)
})

test('seek to the current scene restarts it from 0 with fresh audio', () => {
  film.start()
  tick(0)
  tick(4000)
  film.seek(0)
  expect(made).toHaveLength(2)
  expect(made[0].paused).toBe(true)
  expect([made[1].src, made[1].currentTime, made[1].paused]).toEqual(['/audio/a.mp3', 0, false])
})

test('back restarts a scene that has run a while, else goes to the previous one; skip goes to the next', () => {
  film.start()
  tick(0)
  film.skip()
  expect(film.index.value).toBe(1)
  tick(1000)
  film.back()
  expect(film.index.value).toBe(0)
  tick(2000)
  tick(7000)
  film.back()
  expect([film.index.value, film.offset.value]).toEqual([0, 0])
})

test('mute keeps the clock running', () => {
  film.start()
  tick(0)
  film.toggleMute()
  expect(film.muted.value).toBe(true)
  expect(made[0].muted).toBe(true)
  tick(2000)
  expect(film.t.value).toBeCloseTo(2)
  expect(film.playing.value).toBe(true)
})

test('a hidden tab pauses the clock and the audio; back in view it goes on without a jump', () => {
  film.start()
  tick(0)
  tick(1000)
  doc.hidden = true
  doc.listeners.visibilitychange()
  expect(made[0].paused).toBe(true)
  tick(9000)
  expect(film.t.value).toBeCloseTo(1)
  doc.hidden = false
  doc.listeners.visibilitychange()
  expect(made[0].paused).toBe(false)
  tick(20000)
  tick(20500)
  expect(film.t.value).toBeCloseTo(1.5)
})

test('pause stops clock and audio; play resumes', () => {
  film.start()
  tick(0)
  tick(1000)
  film.toggle()
  expect(made[0].paused).toBe(true)
  tick(5000)
  expect(film.t.value).toBeCloseTo(1)
  film.toggle()
  tick(6000)
  tick(7000)
  expect(film.t.value).toBeCloseTo(2)
})

test('a new scene gets its own audio; the end stops the clock and marks the film done', () => {
  film.start()
  tick(0)
  tick(11500)
  expect(film.index.value).toBe(1)
  expect(made.map((a) => a.src)).toEqual(['/audio/a.mp3', '/audio/b.mp3'])
  expect(made[0].paused).toBe(true)
  tick(40000)
  expect(film.done.value).toBe(true)
  expect(film.playing.value).toBe(false)
  expect(film.t.value).toBe(37)
})

test('start muted (recording) plays muted from the first frame', () => {
  film.start({ muted: true })
  expect(made[0].muted).toBe(true)
  tick(0)
  tick(1000)
  expect(film.t.value).toBeCloseTo(1)
})

test('start marks the clock start on globalThis.__filmStart (the recorder aligns the audio with it)', () => {
  tick(0)
  clock = 750
  film.start({ muted: true })
  expect(globalThis.__filmStart).toBe(750)
  delete globalThis.__filmStart
})

test('captionAt: entries share the audio by length, the insight comes last and stays through the pause', () => {
  const s = { narration: ['aaaa', 'aaaa'], insight: 'aa' } // 4 + 4 + 2 characters over 10 s
  expect(captionAt(s, 10, 0)).toBe(0)
  expect(captionAt(s, 10, 3.9)).toBe(0)
  expect(captionAt(s, 10, 4)).toBe(1)
  expect(captionAt(s, 10, 8.5)).toBe(2)
  expect(captionAt(s, 10, 10)).toBe(2)
})

test('runOffset: a run starts when its panels first appear', () => {
  const s = { narration: ['aaaa', 'aaaa'], insight: 'aa' }
  expect(runOffset(s, 10, 6, [])).toBe(6)
  expect(runOffset(s, 10, 6, [0])).toBe(2) // the model shows from entry 1 (at 4 s)
})

test('runWindow: the run has until the next study caption, else the scene end', () => {
  const s = { narration: ['aaaa', 'aaaa'], insight: 'aa' } // captions start at 0, 4, 8 of 10 s
  expect(runWindow(s, 10, [])).toBe(10)
  expect(runWindow(s, 10, [1])).toBe(4)
  expect(runWindow(s, 10, [0])).toBe(6)
})

test('roundAt: seeds alone for the lead-in, then round by round, ending on the last round', () => {
  expect(roundAt(0, 10, 30)).toBe(0)
  expect(roundAt(1.4, 10, 30)).toBe(0)
  expect(roundAt(1.5 + 0.61, 10, 30)).toBe(1)
  expect(roundAt(100, 10, 30)).toBe(10)
  expect(roundAt(100, 0, 30)).toBe(0)
  // long runs are squeezed into half the scene
  expect(roundAt(1.5 + 15, 100, 30)).toBe(100)
})

test('playing, the audio is put back on the clock about once a second when it drifts more than 0.3 s', () => {
  film.start()
  tick(0)
  made[0].currentTime = 0 // a buffering mp3: the element stands still while the clock runs
  tick(500)
  expect(made[0].currentTime).toBe(0) // not yet: at most one check per second
  tick(1000)
  expect(made[0].currentTime).toBeCloseTo(1)
  made[0].currentTime = 1.8 // within 0.3 s of the clock at the next check: left alone
  tick(2000)
  expect(made[0].currentTime).toBe(1.8)
  expect(made).toHaveLength(1)
})
