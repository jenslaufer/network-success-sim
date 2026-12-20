import { expect, test } from 'vitest'
import { sceneAt, timeline, treeLayout } from './film.js'

const scenes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const durations = { a: 10, b: 20, c: 5 }

test('timeline: durations plus a pause after each scene but the last', () => {
  expect(timeline(scenes, durations, 1)).toEqual([
    { id: 'a', start: 0, end: 10 },
    { id: 'b', start: 11, end: 31 },
    { id: 'c', start: 32, end: 37 },
  ])
  expect(timeline(scenes, durations).at(-1).end).toBeCloseTo(35 + 2 * 1.2)
})

test('timeline: a missing duration throws, naming the scene', () => {
  expect(() => timeline(scenes, { a: 1, b: 2 })).toThrow(/c/)
  expect(() => timeline(scenes, { a: 1, b: 2, c: 'x' })).toThrow(/c/)
})

test('sceneAt: start, inside, boundary, pause, past the end', () => {
  const tl = timeline(scenes, durations, 1)
  expect(sceneAt(tl, 0)).toEqual({ index: 0, offset: 0 })
  expect(sceneAt(tl, 4)).toEqual({ index: 0, offset: 4 })
  expect(sceneAt(tl, 10.5)).toEqual({ index: 0, offset: 10 }) // in the pause: the scene's last frame
  expect(sceneAt(tl, 11)).toEqual({ index: 1, offset: 0 }) // exactly on the boundary: the next scene
  expect(sceneAt(tl, 36)).toEqual({ index: 2, offset: 4 })
  expect(sceneAt(tl, 1000)).toEqual({ index: 2, offset: 5 })
})

test('treeLayout: a star has the root at y = 0 and every leaf at y = 1', () => {
  const l = treeLayout([-1, 0, 0, 0, 0], 0)
  expect(l.get(0).y).toBe(0)
  for (const d of [1, 2, 3, 4]) expect(l.get(d).y).toBe(1)
  expect([1, 2, 3, 4].map((d) => l.get(d).x)).toEqual([0, 1 / 3, 2 / 3, 1])
})

test('treeLayout: on a path y grows with depth; x stays in [0, 1]; unreached dots are left out', () => {
  const l = treeLayout([-1, 0, 1, 2, -1], 0)
  expect([0, 1, 2, 3].map((d) => l.get(d).y)).toEqual([0, 1 / 3, 2 / 3, 1])
  expect(l.has(4)).toBe(false)
  for (const { x, y } of l.values()) for (const v of [x, y]) expect(v >= 0 && v <= 1).toBe(true)
})

test('treeLayout: a lone root sits in the middle; parents sit over their children', () => {
  expect(treeLayout([-1], 0).get(0)).toEqual({ x: 0.5, y: 0 })
  const l = treeLayout([-1, 0, 0, 1, 1], 0)
  expect(l.get(1).x).toBeCloseTo((l.get(3).x + l.get(4).x) / 2)
})

test('sceneAt: an empty timeline throws instead of failing on undefined', () => {
  expect(() => sceneAt([], 0)).toThrow(/empty timeline/)
})

test('REALITY_CAPTIONS: every study scene has an entry, each index names a narration line in both languages', async () => {
  const { readFileSync } = await import('node:fs')
  const { initSync, film_texts } = await import('../wasm/webcore.js')
  const { REALITY_CAPTIONS } = await import('./film.js')
  initSync({ module: readFileSync(new URL('../wasm/webcore_bg.wasm', import.meta.url)) })
  for (const lang of ['de', 'en']) {
    const scenes = JSON.parse(film_texts(lang)).scenes
    for (const s of scenes) {
      const idx = REALITY_CAPTIONS[s.id]
      expect(Boolean(idx), `${lang} ${s.id}`).toBe(s.reality.length > 0)
      for (const i of idx ?? []) expect(i, `${lang} ${s.id}`).toBeLessThan(s.narration.length)
    }
    for (const id of Object.keys(REALITY_CAPTIONS)) expect(scenes.map((s) => s.id), lang).toContain(id)
  }
})

test('loadDurations: the parsed JSON on 200; a clear error on a bad status or a network failure', async () => {
  const { loadDurations } = await import('./film.js')
  const ok = async () => ({ ok: true, status: 200, json: async () => ({ de: { a: 1 } }) })
  await expect(loadDurations(ok)).resolves.toEqual({ de: { a: 1 } })
  const missing = async () => ({ ok: false, status: 404, json: async () => ({}) })
  await expect(loadDurations(missing)).rejects.toThrow(/durations\.json.*404.*make voice/)
  const offline = async () => { throw new TypeError('Failed to fetch') }
  await expect(loadDurations(offline)).rejects.toThrow(/durations\.json.*Failed to fetch/)
})

test('keyAction: player keys act inside the player, or on the page while the stage is in view; never in fields or with modifiers', async () => {
  const { keyAction } = await import('./film.js')
  const body = { tagName: 'BODY' }
  const k = (key, target = body, mods = {}) => ({ key, target, altKey: false, ctrlKey: false, metaKey: false, ...mods })
  const on = { inside: false, visible: true, started: true }
  expect(keyAction(k(' '), on)).toBe('toggle')
  expect(keyAction(k('ArrowLeft'), on)).toBe('back')
  expect(keyAction(k('ArrowRight'), on)).toBe('skip')
  expect(keyAction(k('m'), on)).toBe('mute')
  expect(keyAction(k('M'), on)).toBe('mute')
  expect(keyAction(k('x'), on)).toBe(null)
  // scrolled to the transcript: Space and arrows scroll the page
  const away = { ...on, visible: false }
  for (const key of [' ', 'ArrowLeft', 'ArrowRight', 'm']) expect(keyAction(k(key), away)).toBe(null)
  // focus in the player: keys act even when the stage is half out of view
  expect(keyAction(k(' ', { tagName: 'BUTTON' }), { ...away, inside: true })).toBe('toggle')
  // focus on a link or button outside the player: the page's own keys; on the transcript text with the stage in view: the player's
  expect(keyAction(k(' ', { tagName: 'A' }), on)).toBe(null)
  expect(keyAction(k(' ', { tagName: 'BUTTON' }), on)).toBe(null)
  expect(keyAction(k(' ', { tagName: 'ARTICLE' }), on)).toBe('toggle')
  expect(keyAction(k(' ', { tagName: 'ARTICLE' }), away)).toBe(null)
  expect(keyAction(k(' ', { tagName: 'INPUT' }), { ...on, inside: true })).toBe(null)
  expect(keyAction(k(' ', body, { ctrlKey: true }), on)).toBe(null)
  // before the start only Space starts
  expect(keyAction(k(' '), { ...on, started: false })).toBe('start')
  expect(keyAction(k('ArrowRight'), { ...on, started: false })).toBe(null)
})
