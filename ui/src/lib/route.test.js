import { expect, test } from 'vitest'
import { pagePaths, parseHash, parseUrl, toPath } from './route.js'

const opts = { chapters: 6, laws: 5, models: ['ba', 'er', 'fitness'], metrics: ['degree', 'distance', 'neighbour'], langs: ['de', 'en'] }

test('tour pages: language and 1-based chapter in the path', () => {
  expect(parseUrl('/en/tour/3/', '', opts)).toEqual({ lang: 'en', route: { mode: 'tour', chapter: 3 } })
  expect(parseUrl('/de/tour/6/', '', opts)).toEqual({ lang: 'de', route: { mode: 'tour', chapter: 6 } })
  expect(parseUrl('/de/tour/6', '', opts)).toEqual({ lang: 'de', route: { mode: 'tour', chapter: 6 } })
  expect(parseUrl('/en/tour/1/index.html', '', opts)).toEqual({ lang: 'en', route: { mode: 'tour', chapter: 1 } })
})

test('a bad chapter keeps the language but names no state', () => {
  for (const p of ['/en/tour/0/', '/en/tour/7/', '/en/tour/x/', '/en/tour/', '/en/tour/1/2/', '/en/'])
    expect(parseUrl(p, '', opts), p).toEqual({ lang: 'en', route: null })
})

test('explore: rule and question stay in the hash; missing parts take defaults', () => {
  expect(parseUrl('/en/explore/', '#ba/distance', opts)).toEqual({ lang: 'en', route: { mode: 'explore', model: 'ba', metric: 'distance' } })
  expect(parseUrl('/de/explore/', '#er', opts)).toEqual({ lang: 'de', route: { mode: 'explore', model: 'er', metric: 'degree' } })
  expect(parseUrl('/de/explore/', '', opts)).toEqual({ lang: 'de', route: { mode: 'explore', model: 'ba', metric: 'degree' } })
  expect(parseUrl('/de/explore/', '#ws/degree', opts)).toEqual({ lang: 'de', route: { mode: 'explore', model: 'ba', metric: 'degree' } })
})

test('the site root names no language; old hash links still name their state', () => {
  expect(parseUrl('/', '', opts)).toEqual({ lang: null, route: null })
  expect(parseUrl('/index.html', '', opts)).toEqual({ lang: null, route: null })
  expect(parseUrl('/', '#tour/3', opts)).toEqual({ lang: null, route: { mode: 'tour', chapter: 3 } })
  expect(parseUrl('/', '#explore/ba/distance', opts)).toEqual({ lang: null, route: { mode: 'explore', model: 'ba', metric: 'distance' } })
})

test('unknown paths name neither language nor state', () => {
  for (const p of ['/fr/tour/1/', '/reports/', '/tour/1/', '/en/laws/']) expect(parseUrl(p, '', opts), p).toEqual({ lang: null, route: null })
})

test('the last chapter keeps a law in the hash, so links can land on it', () => {
  expect(parseUrl('/en/tour/6/', '#law-2', opts)).toEqual({ lang: 'en', route: { mode: 'tour', chapter: 6, law: 2 } })
  expect(parseUrl('/en/tour/3/', '#law-2', opts)).toEqual({ lang: 'en', route: { mode: 'tour', chapter: 3 } })
  expect(parseUrl('/en/tour/6/', '#law-6', opts)).toEqual({ lang: 'en', route: { mode: 'tour', chapter: 6 } })
  expect(parseUrl('/en/tour/6/', '#law-x', opts)).toEqual({ lang: 'en', route: { mode: 'tour', chapter: 6 } })
})

test('paths round-trip', () => {
  for (const [p, h] of [['/en/tour/1/', ''], ['/de/tour/6/', ''], ['/de/tour/6/', '#law-5'], ['/en/explore/', '#fitness/neighbour']]) {
    const { lang, route } = parseUrl(p, h, opts)
    expect(toPath(lang, route)).toBe(p + h)
  }
})

test('indexable pages: every chapter and Explore in both languages, without hash', () => {
  const paths = pagePaths(opts)
  expect(paths).toHaveLength(2 * (6 + 1))
  expect(paths).toContain('/de/tour/1/')
  expect(paths).toContain('/en/tour/6/')
  expect(paths).toContain('/en/explore/')
  expect(paths.every((p) => !p.includes('#'))).toBe(true)
})

// legacy: links shared before the path URLs
test('old hash links: tour chapters are 1-based', () => {
  expect(parseHash('#tour/3', opts)).toEqual({ mode: 'tour', chapter: 3 })
  expect(parseHash('#tour', opts)).toEqual({ mode: 'tour', chapter: 1 })
  expect(parseHash('#tour/0', opts)).toBeNull()
  expect(parseHash('#tour/7', opts)).toBeNull()
  expect(parseHash('#tour/x', opts)).toBeNull()
})

test('old hash links: explore names rule and question', () => {
  expect(parseHash('#explore/ba/distance', opts)).toEqual({ mode: 'explore', model: 'ba', metric: 'distance' })
  expect(parseHash('#explore/er', opts)).toEqual({ mode: 'explore', model: 'er', metric: 'degree' })
  expect(parseHash('#explore/ws/degree', opts)).toBeNull()
  for (const h of ['', '#', '#laws', 'tour/1', '#tour/1/2']) expect(parseHash(h, opts)).toBeNull()
})
