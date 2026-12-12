import { expect, test } from 'vitest'
import { lawChapters } from './story.js'

test('laws link back to the chapters that show them, not to the closing laws chapter', () => {
  const story = [
    { metric: 'degree', laws: [1] },
    { metric: 'degree', laws: [] },
    { metric: 'degree', laws: [2, 3] },
    { metric: null, laws: [1, 2, 3, 4, 5] },
  ]
  expect(lawChapters(story)).toEqual({ 1: [1], 2: [3], 3: [3] })
})
