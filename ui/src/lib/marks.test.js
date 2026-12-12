import { expect, test } from 'vitest'
import { hubLabel, hubOf, marks, topIds } from './marks.js'

test('the hub is the dot with most contacts; a tie goes to the older dot', () => {
  expect(hubOf([2, 5, 3, 5])).toBe(1)
  expect(hubOf([4, 4])).toBe(0)
  expect(hubOf([])).toBeNull()
})

test('top 5 % rounds up, at least one, ties to the older dot', () => {
  const deg = Array.from({ length: 40 }, (_, i) => (i === 7 || i === 30 ? 9 : 2))
  expect([...topIds(deg)].sort((a, b) => a - b)).toEqual([7, 30])
  expect([...topIds([1, 3, 3])]).toEqual([1])
  expect(topIds([]).size).toBe(0)
})

test('mark kinds: top5 outlines the top and labels the hub, hub only the hub, none nothing', () => {
  const deg = [5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 9]
  expect(marks('top5', deg)).toEqual({ outline: new Set([21, 0]), hub: 21 })
  expect(marks('hub', deg)).toEqual({ outline: new Set([21]), hub: 21 })
  expect(marks('none', deg)).toEqual({ outline: new Set(), hub: null })
  expect(marks(undefined, deg).hub).toBeNull()
})

const ui = { biggest: 'biggest', arrivedNo: 'arrived no.', quality: 'quality', contacts: 'contacts', locale: 'en-US' }

test('hub label speaks of arrival, quality only where it exists, contacts in pure chance', () => {
  expect(hubLabel(ui, 'ba', { id: 0, degree: 40, fitness: 1 })).toBe('biggest: arrived no. 1')
  expect(hubLabel(ui, 'fitness', { id: 3, degree: 40, fitness: 0.936 })).toBe('biggest: arrived no. 4 · quality 0.94')
  expect(hubLabel(ui, 'er', { id: 17, degree: 11, fitness: 1 })).toBe('biggest: 11 contacts')
  expect(hubLabel({ ...ui, locale: 'de-DE' }, 'fitness', { id: 0, degree: 1, fitness: 0.5 })).toContain('0,50')
})
