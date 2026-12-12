import { expect, test } from 'vitest'
import { parseHash, toHash } from './route.js'

const opts = { chapters: 6, models: ['ba', 'er', 'fitness'], metrics: ['degree', 'distance', 'neighbour'] }

test('tour chapters are 1-based', () => {
  expect(parseHash('#tour/3', opts)).toEqual({ mode: 'tour', chapter: 3 })
  expect(parseHash('#tour', opts)).toEqual({ mode: 'tour', chapter: 1 })
  expect(parseHash('#tour/0', opts)).toBeNull()
  expect(parseHash('#tour/7', opts)).toBeNull()
  expect(parseHash('#tour/x', opts)).toBeNull()
})

test('explore names rule and question; missing parts take defaults', () => {
  expect(parseHash('#explore/ba/distance', opts)).toEqual({ mode: 'explore', model: 'ba', metric: 'distance' })
  expect(parseHash('#explore/er', opts)).toEqual({ mode: 'explore', model: 'er', metric: 'degree' })
  expect(parseHash('#explore', opts)).toEqual({ mode: 'explore', model: 'ba', metric: 'degree' })
  expect(parseHash('#explore/ws/degree', opts)).toBeNull()
  expect(parseHash('#explore/ba/height', opts)).toBeNull()
})

test('anything else is no route', () => {
  for (const h of ['', '#', '#laws', 'tour/1', '#tour/1/2']) expect(parseHash(h, opts)).toBeNull()
})

test('serialising round-trips', () => {
  for (const h of ['#tour/1', '#tour/6', '#explore/fitness/neighbour']) expect(toHash(parseHash(h, opts))).toBe(h)
})
