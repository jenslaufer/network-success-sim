import { expect, test } from 'vitest'
import { FAST, SLOW, finalEdges, pace } from './pace.js'

test('slow start, linear ramp, fast tail', () => {
  expect(pace(0)).toBe(SLOW)
  expect(pace(0.079)).toBe(SLOW)
  expect(pace(0.19)).toBeCloseTo((SLOW + FAST) / 2)
  expect(pace(0.3)).toBe(FAST)
  expect(pace(1)).toBe(FAST)
})

test('never slows down as the network grows', () => {
  const ps = Array.from({ length: 101 }, (_, i) => i / 100)
  for (let i = 1; i < ps.length; i++) expect(pace(ps[i])).toBeGreaterThanOrEqual(pace(ps[i - 1]))
})

test('the final edge count is the BA count, ER matches it', () => {
  expect(finalEdges(100, 2)).toBe(3 + 97 * 2)
  expect(finalEdges(400, 2)).toBe(797)
})

/** Seconds for a run that adds m edges per step, starting from `start` edges. */
function duration(start, n, m) {
  const total = finalEdges(n, m)
  let [edges, t, acc] = [start, 0, 0]
  const dt = 1 / 60
  while (edges < total) {
    acc += dt * pace(edges / total)
    while (acc >= 1 && edges < total) {
      acc -= 1
      edges += m
    }
    t += dt
  }
  return t
}

test('a run of 400 dots lasts about 20 seconds, for growth and for pure chance', () => {
  for (const start of [3, 0]) {
    const t = duration(start, 400, 2)
    expect(t).toBeGreaterThan(15)
    expect(t).toBeLessThan(25)
  }
})
