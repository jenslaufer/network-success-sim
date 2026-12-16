import { expect, test } from 'vitest'
import { ringBounds, ringPosition } from './ring.js'
import { drawnPart } from './structures.js'

// The small world is drawn as Watts & Strogatz drew it: dots on a fixed circle in ring order,
// so the ring shows as a ring and the few shortcuts cut across as chords.
test('ring neighbours sit next to each other on one circle, the whole ring closes', () => {
  const n = 625
  const r = Math.hypot(ringPosition(0, n).x, ringPosition(0, n).y)
  const gap = (a, b) => Math.hypot(ringPosition(a, n).x - ringPosition(b, n).x, ringPosition(a, n).y - ringPosition(b, n).y)
  for (const id of [1, 100, 312, 624]) expect(Math.hypot(ringPosition(id, n).x, ringPosition(id, n).y)).toBeCloseTo(r, 6)
  expect(gap(0, 1)).toBeCloseTo(gap(311, 312), 6)
  expect(gap(624, 0)).toBeCloseTo(gap(0, 1), 6) // the wrap is a neighbour too
  expect(gap(0, 312)).toBeGreaterThan(100 * gap(0, 1)) // across the ring is far
})

test('the view frames the whole circle from the first dot on', () => {
  const b = ringBounds(625)
  const r = Math.hypot(ringPosition(0, 625).x, ringPosition(0, 625).y)
  expect(b).toEqual({ x0: -r, y0: -r, x1: r, y1: r })
})

test('only the small world is drawn on the ring', () => {
  const data = { n: 8, edges: [0, 1, 1, 2, 2, 3] }
  expect(drawnPart('small-world', data, 2, 7).ring).toBe(8)
  for (const k of ['random', 'scale-free', 'hierarchical']) expect(drawnPart(k, data, 2, 7).ring).toBeUndefined()
})

// To compare it with the others, the small world ends in the same free layout: the first
// shortcut lets go of the ring, and the shortcuts pull it together.
test('the first shortcut lets the dots go', () => {
  const data = { n: 20, edges: [0, 1, 0, 3, 19, 0, 17, 0, 0, 10, 4, 5] } // ring links incl. wraps, then 0-10
  expect(drawnPart('small-world', data, 4, 1).ring).toBe(20)
  expect(drawnPart('small-world', data, 5, 1).ring).toBeUndefined()
  expect(drawnPart('small-world', data, 6, 1).ring).toBeUndefined()
})

test('the drawn part holds the first links, their dots and degrees', () => {
  const g = drawnPart('small-world', { n: 4, edges: [0, 1, 1, 2, 2, 3] }, 2, 7)
  expect(g).toMatchObject({ run: 7, model: 'er', n: 3, edges: [0, 1, 1, 2], degrees: [1, 2, 1] })
  expect(drawnPart('random', { n: 4, edges: [0, 1] }, 1, 1).n).toBe(4) // all dots from the start
  expect(drawnPart('scale-free', { n: 4, edges: [0, 1] }, 1, 1).model).toBe('ba')
})
