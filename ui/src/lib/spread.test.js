import { expect, test } from 'vitest'
import { addRun, cumulative, dotStates, runLabel } from './spread.js'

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

test('runLabel: names in the page language, dots counted from 1 like the tooltip', () => {
  const run = { kind: 'scale-free', p: 0.3, theta: 2, d: 3, seed: { role: 'hub' } }
  const ctx = (lang) => ({
    kinds: [{ id: 'scale-free', name: lang === 'de' ? 'Skalenfrei' : 'Scale-free' }],
    roles: { hub: lang === 'de' ? 'Größter Hub' : 'Biggest hub' },
    ui: { dot: lang === 'de' ? 'Punkt' : 'Dot' },
  })
  expect(runLabel(run, ctx('de'))).toBe('Skalenfrei · p 30\u00a0% · θ 2 · d 3 · Größter Hub')
  expect(runLabel({ ...run, seed: { dot: 518 } }, ctx('de'))).toContain('· Punkt 519')
  expect(runLabel({ ...run, seed: { dot: 0 } }, ctx('en'))).toBe('Scale-free · p 30\u00a0% · θ 2 · d 3 · Dot 1')
})
