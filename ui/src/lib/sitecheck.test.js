import { expect, test } from 'vitest'
import { checkSite, visibleText } from './sitecheck.js'

const O = 'https://network.solytics.de'
const words = 'Every newcomer links to two dots and prefers the popular ones. '.repeat(6)
const page = (path, { title = `T ${path}`, canonical = path, text = words, hreflang = true } = {}) => ({
  path,
  html: `<html><head><title>${title}</title>
    ${canonical ? `<link rel="canonical" href="${O}${canonical}">` : ''}
    ${hreflang ? ['de', 'en', 'x-default'].map((l) => `<link rel="alternate" hreflang="${l}" href="${O}${path}">`).join('') : ''}
  </head><body><div id="app"><h1>Title</h1><p>${text}</p></div>
  <script type="module" src="/assets/x.js"></script></body></html>`,
})
const map = (...paths) => paths.map((p) => `<url><loc>${O}${p}</loc></url>`).join('')

test('visible text: tags, scripts and TeX source dropped, entities decoded, spaces collapsed', () => {
  const html = '<div id="app"><p>a &amp; <b>b</b>\n\n c</p><script>x()</script><annotation encoding="application/x-tex">k_i</annotation></div>'
  expect(visibleText(html)).toBe('a & b c')
  expect(visibleText('<div id="other">x</div>')).toBe('')
})

test('a sound site passes', () => {
  expect(checkSite([page('/'.concat('en/tour/1/')), page('/', { canonical: '/en/tour/1/', title: 'T /en/tour/1/' })], map('/en/tour/1/'))).toEqual([])
})

test('too little visible text in the mount element fails', () => {
  expect(checkSite([page('/a/', { text: 'short' })], map('/a/'))).toEqual([expect.stringMatching(/\/a\/: .*visible text/)])
})

test('duplicate titles among canonical pages fail', () => {
  const errs = checkSite([page('/a/', { title: 'Same' }), page('/b/', { title: 'Same' })], map('/a/', '/b/'))
  expect(errs).toEqual([expect.stringMatching(/\/b\/: title "Same" also on \/a\//)])
})

test('missing canonical, missing hreflang, or a page missing from the sitemap fail', () => {
  expect(checkSite([page('/a/', { canonical: null })], map('/a/'))).toEqual([expect.stringMatching(/\/a\/: no canonical/)])
  expect(checkSite([page('/a/', { hreflang: false })], map('/a/'))).toEqual([
    expect.stringMatching(/hreflang de/),
    expect.stringMatching(/hreflang en/),
    expect.stringMatching(/hreflang x-default/),
  ])
  expect(checkSite([page('/a/')], map('/b/'))).toEqual([expect.stringMatching(/\/a\/: not in the sitemap/)])
})

test('a page that points elsewhere must point to a page of the site', () => {
  expect(checkSite([page('/', { canonical: '/gone/' })], map())).toEqual([expect.stringMatching(/\/: canonical .*\/gone\/ is no page/)])
})
