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
