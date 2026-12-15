import { expect, test } from 'vitest'
import { REVEAL_S, revealed } from './reveal.js'

test('nothing at first, everything after REVEAL_S seconds, never more', () => {
  expect(revealed(0, 1875)).toBe(0)
  expect(revealed(REVEAL_S, 1875)).toBe(1875)
  expect(revealed(REVEAL_S * 3, 1875)).toBe(1875)
})

test('slow start: the first links come one by one, then faster', () => {
  expect(revealed(REVEAL_S * 0.2, 2000)).toBeLessThan(2000 * 0.05)
  const ts = Array.from({ length: 101 }, (_, i) => (i / 100) * REVEAL_S)
  for (let i = 1; i < ts.length; i++) expect(revealed(ts[i], 2000)).toBeGreaterThanOrEqual(revealed(ts[i - 1], 2000))
})
