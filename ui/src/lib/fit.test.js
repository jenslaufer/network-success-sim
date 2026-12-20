import { expect, test } from 'vitest'
import { centring, fitView } from './fit.js'

const P = (v, [x, y]) => [v.sx * x + v.x, v.sy * y + v.y]

test('bounds with the box aspect fill it edge to edge, minus the margin', () => {
  const v = fitView({ x0: -100, y0: -50, x1: 100, y1: 50 }, 420, 220, { pad: 10 })
  expect(v.sx).toBeCloseTo(2)
  expect(v.sy).toBeCloseTo(2)
  expect(P(v, [-100, -50])).toEqual([10, 10])
  expect(P(v, [100, 50])).toEqual([410, 210])
})

test('a round cloud in a wide box is stretched sideways, at most by `stretch`', () => {
  const v = fitView({ x0: -50, y0: -50, x1: 50, y1: 50 }, 800, 200, { pad: 0, stretch: 1.25 })
  expect(v.sy).toBeCloseTo(2)
  expect(v.sx).toBeCloseTo(2.5)
  expect(P(v, [0, 0])).toEqual([400, 100]) // centred
})

test('a slight mismatch is stretched away entirely', () => {
  const v = fitView({ x0: 0, y0: 0, x1: 100, y1: 100 }, 390, 306, { pad: 0, stretch: 1.3 })
  expect(P(v, [0, 0])).toEqual([0, 0])
  expect(P(v, [100, 100])[0]).toBeCloseTo(390)
  expect(P(v, [100, 100])[1]).toBeCloseTo(306)
})

test('the top band stays free for the hub label', () => {
  const v = fitView({ x0: 0, y0: 0, x1: 10, y1: 10 }, 300, 300, { pad: 8, top: 28, max: 100 })
  expect(P(v, [5, 0])[1]).toBeCloseTo(36)
  expect(P(v, [5, 10])[1]).toBeCloseTo(292)
})

test('a few dots are not blown up beyond the zoom cap', () => {
  const v = fitView({ x0: 0, y0: 0, x1: 1, y1: 1 }, 400, 400, { pad: 0, max: 4 })
  expect(v.sx).toBe(4)
  expect(v.sy).toBe(4)
})

test('degenerate boxes and bounds give finite numbers', () => {
  const v = fitView({ x0: 3, y0: 3, x1: 3, y1: 3 }, 0, 0)
  for (const k of ['sx', 'sy', 'x', 'y']) expect(Number.isFinite(v[k])).toBe(true)
})

test('centring forces shape the cloud like the box: weaker sideways when wide', () => {
  expect(centring(300, 300)).toEqual({ x: 0.04, y: 0.04 })
  const wide = centring(800, 400)
  expect(wide.x / wide.y).toBeCloseTo(1 / 4)
  const tall = centring(300, 600)
  expect(tall.x / tall.y).toBeCloseTo(4)
  const extreme = centring(2000, 100)
  expect(extreme.x / extreme.y).toBeCloseTo(1 / 6.25) // aspect capped at 2.5
})

test('easeView: a new run starts on its fit (no frame from the default view); later frames ease 15 % of the way', async () => {
  const { easeView } = await import('./fit.js')
  const target = { sx: 2, sy: 3, x: 400, y: 300 }
  expect(easeView({ sx: 1, sy: 1, x: 0, y: 0 }, target, true)).toEqual(target)
  const v = easeView({ sx: 1, sy: 1, x: 0, y: 0 }, target, false)
  expect(v.sx).toBeCloseTo(1.15)
  expect(v.x).toBeCloseTo(60)
})
