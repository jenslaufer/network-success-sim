import { expect, test } from 'vitest'
import { addRun, startInfo, cumulative, dotStates, reachCurve, reachShare, roundSeconds, runLabel } from './spread.js'

test('dotStates: 0 untouched, 1 adopted by this round, 2 seed, 3 the chosen start dot (first seed)', () => {
  expect(Array.from(dotStates([0, 1, -1, 2, 0], [0, 4], 1))).toEqual([3, 1, 0, 0, 2])
  expect(Array.from(dotStates([0, 1, -1, 2, 0], [0, 4], 2))).toEqual([3, 1, 0, 1, 2])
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

test('reachShare: adopters beyond the seeds, as a share of the dots beyond the seeds', () => {
  expect(reachShare([7, 3, 0], 107)).toBeCloseTo(3 / 100)
  expect(reachShare([7], 107)).toBe(0)
  expect(reachShare([7, 93], 100)).toBe(1)
  expect(reachShare([7], 7)).toBe(0) // nobody outside the seeds
})

test('roundSeconds: 0.6 s a round, capped so a run never plays longer than 15 s', () => {
  expect(roundSeconds(10)).toBe(0.6)
  expect(roundSeconds(25)).toBe(0.6)
  expect(roundSeconds(60)).toBeCloseTo(0.25)
  expect(roundSeconds(60) * 60).toBeCloseTo(15)
  expect(roundSeconds(0)).toBe(0.6)
})

test('reachCurve: percent beyond the seeds, from 0 at round 0 to the final reach', () => {
  expect(reachCurve([7, 10, 12], 107)).toEqual([{ round: 0, share: 0 }, { round: 1, share: 3 }, { round: 2, share: 5 }])
  expect(reachCurve([7, 107], 107).at(-1).share).toBe(100)
  expect(reachCurve([], 10)).toEqual([])
})

// The start dot's character: its contacts, its rank when it is among the top half, the network's mean.
const de = { locale: 'de-DE', seedFrom: 'Start bei', contact: 'Kontakt', contacts: 'Kontakte', top: 'oberste', mean: 'Schnitt im Netz' }
test('start info names contacts, top share and the mean', () => {
  const degrees = [10, 2, 2, 2, 2, 1, 1, 1, 1, 2] // mean 2.4
  expect(startInfo(degrees, 0, de)).toBe('Start bei: 10 Kontakte · oberste 10\u00a0% · Schnitt im Netz 2,4')
})
test('start info leaves out the rank below the top half and says one contact', () => {
  const degrees = [10, 2, 2, 2, 2, 1, 1, 1, 1, 2]
  expect(startInfo(degrees, 5, de)).toBe('Start bei: 1 Kontakt · Schnitt im Netz 2,4')
})
test('start info rounds a tiny top share up to 1 %', () => {
  const degrees = Array.from({ length: 1000 }, (_, i) => (i === 7 ? 90 : 3))
  expect(startInfo(degrees, 7, de)).toBe('Start bei: 90 Kontakte · oberste 1\u00a0% · Schnitt im Netz 3,1')
})
