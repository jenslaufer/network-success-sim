import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createRenderer } from 'vue'

// the wasm core, replaced: one structure of 10 dots; the next run's rounds are set per test
let perRound = [3, 2, 1, 0]
vi.mock('../wasm/webcore.js', () => ({
  structure: () => JSON.stringify({ n: 10, edges: [0, 1, 1, 2, 2, 3] }),
  spread_role_dot: () => 0,
  spread: () =>
    JSON.stringify({
      seeds: [0, 1, 2].slice(0, perRound[0]),
      adopted_at: [0, 0, 0, 1, 1, 2, -1, -1, -1, -1].slice(0, 10),
      per_round: perRound,
      reach: (perRound.reduce((a, b) => a + b, 0) - perRound[0]) / (10 - perRound[0]),
    }),
}))
const { useSpread } = await import('./useSpread.js')

// a renderer with no DOM, so the composable's lifecycle hooks run in a real component
const { createApp } = createRenderer({
  patchProp() {}, insert() {}, remove() {}, createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null,
})

let frames, cancelled, sp, app
const pending = () => frames.filter(Boolean)
const tick = (now) => {
  const i = frames.findLastIndex(Boolean)
  const cb = frames[i]
  frames[i] = null
  cb?.(now)
}
beforeEach(() => {
  frames = []
  cancelled = []
  vi.stubGlobal('requestAnimationFrame', (cb) => (frames.push(cb), frames.length))
  vi.stubGlobal('cancelAnimationFrame', (id) => (cancelled.push(id), (frames[id - 1] = null)))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  app = createApp({ setup() { sp = useSpread(); return () => null } })
  app.mount({})
})
afterEach(() => {
  app.unmount()
  vi.unstubAllGlobals()
})

// Defaults where the start place shows: a product that needs two friends, half the tellings land.
test('presets p 50 %, two friends needed, three rounds of talk, hub as the role preset', () => {
  expect([sp.p.value, sp.theta.value, sp.d.value, sp.role.value]).toEqual([0.5, 2, 3, 'hub'])
})

test('opening a structure waits for a start: no run, every dot untouched, nothing pressed', () => {
  sp.start('random')
  expect(sp.result.value).toBeNull()
  expect(pending()).toHaveLength(0)
  expect(Array.from(sp.states.value)).toEqual(new Array(10).fill(0))
  expect(sp.byRole.value).toBe(false)
  sp.theta.value = 1 // controls set before the start do not run it
  return Promise.resolve().then(() => {
    expect(sp.result.value).toBeNull()
    expect(sp.history.value).toHaveLength(0)
  })
})

test('a tapped dot starts the run there', () => {
  perRound = [3, 2, 1, 0]
  sp.start('random')
  sp.seedAt(4)
  expect(sp.dot.value).toBe(4)
  expect(sp.result.value).not.toBeNull()
})

test('a restart mid-run cancels the pending frame; the interrupted run is not filed', () => {
  perRound = [3, 2, 1, 0, 0, 0]
  sp.start('random')
  sp.seedRole('hub')
  tick(0)
  tick(700) // round 1 of 5: still playing
  expect(sp.round.value).toBe(1)
  const id = frames.length
  expect(pending()).toHaveLength(1)
  sp.seedRole('edge')
  expect(cancelled).toContain(id) // the frame of the first run is cancelled
  expect(sp.history.value).toHaveLength(0)
  // the restarted run plays to its end and is the only one filed
  let now = 0
  while (pending().length) tick((now += 10000))
  expect(sp.history.value).toHaveLength(1)
  expect(sp.history.value[0].seed).toEqual({ role: 'edge' })
})

test('a dead run ends at its last round, is filed once, and reached 0 %', () => {
  perRound = [7, 0, 0, 0]
  sp.start('random')
  sp.seedRole('hub')
  let now = 0
  while (pending().length) tick((now += 10000))
  expect(sp.round.value).toBe(3)
  expect(sp.history.value).toHaveLength(1)
  expect(sp.reach.value).toBe(0)
  expect(sp.result.value.reach).toBe(0)
  tick((now += 10000)) // nothing left to run
  expect(sp.history.value).toHaveLength(1)
})

test('the live reach grows with the round and ends at the core\'s reach', () => {
  perRound = [3, 2, 1, 0]
  sp.start('random')
  sp.seedRole('hub')
  expect(sp.reach.value).toBe(0)
  tick(0)
  tick(700)
  expect(sp.reach.value).toBeCloseTo(2 / 7)
  let now = 700
  while (pending().length) tick((now += 10000))
  expect(sp.reach.value).toBeCloseTo(sp.result.value.reach)
})
