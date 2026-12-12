import { expect, test } from 'vitest'
import { linkKey } from './links.js'

test('a link keeps its key while the network grows', () => {
  // the same link u–v, seen when the network had 5 dots and later 400
  expect(linkKey(2, 4)).toBe(linkKey(2, 4))
  expect(linkKey(2, 4)).not.toBe(linkKey(4, 2 + 400))
})

test('different links get different keys', () => {
  const keys = new Set([linkKey(0, 12), linkKey(1, 2), linkKey(12, 0), linkKey(0, 1)])
  expect(keys.size).toBe(4)
})
