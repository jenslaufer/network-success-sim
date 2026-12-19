import { expect, test } from 'vitest'
import { addRun, cumulative, dotStates } from './spread.js'

test('dotStates: 0 untouched, 1 adopted by this round, 2 seed', () => {
  expect(Array.from(dotStates([0, 1, -1, 2], [0], 1))).toEqual([2, 1, 0, 0])
  expect(Array.from(dotStates([0, 1, -1, 2], [0], 2))).toEqual([2, 1, 0, 1])
})

test('cumulative sums the rounds', () => {
  expect(cumulative([3, 2, 0])).toEqual([3, 5, 5])
  expect(cumulative([])).toEqual([])
})

test('addRun: newest first, at most 6', () => {
  let h = []
  for (let i = 0; i < 8; i++) h = addRun(h, { label: `r${i}` })
  expect(h).toHaveLength(6)
  expect(h[0].label).toBe('r7')
  expect(h[5].label).toBe('r2')
  expect(addRun(h, { label: 'x' }, 2).map((r) => r.label)).toEqual(['x', 'r7'])
})
