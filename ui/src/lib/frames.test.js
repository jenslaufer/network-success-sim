import { expect, test } from 'vitest'
import { needsDraw, settled } from './frames.js'

const still = { moving: false, dirty: false, fadingUntil: 0, now: 1000, easing: false }

test('a still network is not drawn again', () => {
  expect(needsDraw(still)).toBe(false)
})

test('movement, a change, a fading link or an easing view each ask for a frame', () => {
  expect(needsDraw({ ...still, moving: true })).toBe(true)
  expect(needsDraw({ ...still, dirty: true })).toBe(true)
  expect(needsDraw({ ...still, fadingUntil: 1001 })).toBe(true)
  expect(needsDraw({ ...still, fadingUntil: 1000 })).toBe(false)
  expect(needsDraw({ ...still, easing: true })).toBe(true)
})

test('the view has settled once it is within half a pixel and a thousandth of scale of its target', () => {
  const t = { sx: 2, sy: 2, x: 100, y: 50 }
  expect(settled(t, t)).toBe(true)
  expect(settled({ ...t, x: 100.4 }, t)).toBe(true)
  expect(settled({ ...t, x: 101 }, t)).toBe(false)
  expect(settled({ ...t, sx: 2.01 }, t)).toBe(false)
})
