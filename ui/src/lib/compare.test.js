import { expect, test } from 'vitest'
import { compareEntry, compareRows, heroOf, parseNumber } from './compare.js'

const ORDER = ['ba', 'er', 'fitness']

test('numbers parse with a decimal point or comma', () => {
  expect(parseNumber('27')).toBe(27)
  expect(parseNumber('10,5')).toBe(10.5)
  expect(parseNumber('4.21')).toBe(4.21)
  expect(parseNumber(undefined)).toBeNull()
  expect(parseNumber('NaN')).toBeNull()
})

test('one entry: the filled compare line, and the bar value if the question has a bar', () => {
  expect(compareEntry({ compare: '{top5} % der Verbindungen', bar: 'top5' }, { top5: '27' })).toEqual({
    text: '27\u00a0% der Verbindungen',
    value: 27,
  })
  expect(compareEntry({ compare: '{avg} steps', bar: null }, { avg: '4.21' })).toEqual({ text: '4.21 steps', value: null })
})

test('no strip while only the current rule has a result', () => {
  expect(compareRows({}, 'ba', { text: '27 %', value: 27 }, ORDER)).toEqual([])
  expect(compareRows({ ba: { text: '27 %', value: 27 } }, 'ba', { text: '28 %', value: 28 }, ORDER)).toEqual([])
})

test('rows in rule order; the current rule shows its live value and is marked', () => {
  const stored = { fitness: { text: '35 %', value: 35 }, ba: { text: '27 %', value: 27 }, er: { text: '8 %', value: 8 } }
  const rows = compareRows(stored, 'er', { text: '9 %', value: 9 }, ORDER)
  expect(rows.map((r) => r.model)).toEqual(ORDER)
  expect(rows[1]).toEqual({ model: 'er', text: '9 %', value: 9, current: true })
  expect(rows.filter((r) => r.current)).toHaveLength(1)
})

test('the current rule without a live value falls back to its stored one, or is left out', () => {
  const stored = { ba: { text: '27 %', value: 27 }, er: { text: '8 %', value: 8 } }
  expect(compareRows(stored, 'er', null, ORDER)[1].text).toBe('8 %')
  expect(compareRows({ ba: stored.ba }, 'fitness', null, ORDER)).toEqual([])
})

test('hero number: the first live number of the compare line, with a percent sign if it has one', () => {
  expect(heroOf('{top5}% of links', { top5: '27' })).toEqual({ value: '27', unit: '%' })
  expect(heroOf('{top5} % der Verbindungen', { top5: '27' })).toEqual({ value: '27', unit: '%' })
  expect(heroOf('{avg} steps', { avg: '4.21' })).toEqual({ value: '4.21', unit: '' })
  expect(heroOf('{avg} steps', {})).toBeNull()
})
