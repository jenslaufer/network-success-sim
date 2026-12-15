import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { nextRun } from './runs.js'

test('run ids never repeat', () => {
  const ids = Array.from({ length: 5 }, nextRun)
  expect(new Set(ids).size).toBe(5)
})

// NetworkView clears its dots only when the run id changes; tour and structures share one view,
// so both sources must draw their ids from the same counter (a mode switch once mixed two networks)
test('every network source takes its run id from the shared counter', () => {
  for (const f of ['useGrowth.js', 'useStructure.js']) {
    const src = readFileSync(new URL(`../composables/${f}`, import.meta.url), 'utf8')
    expect(src, f).toContain('run = nextRun()')
    expect(src, f).not.toMatch(/run\+\+/)
  }
})
