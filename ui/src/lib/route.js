// The URL names the state, so it can be linked, indexed and the browser's Back button works:
// /<lang>/tour/<n>/ (chapters 1-based; the last one may add #law-<k>), /<lang>/explore/#<rule>/<question>
// /<lang>/structures/<kind>/ or /<lang>/spreading/<kind>/ (p, θ and seed are view state, not in the URL), /<lang>/film/.
// `/` names no language; old hash links (#tour/3, #explore/ba/distance) still name their state there.

/** {lang, route}: lang null if the path names none, route null if it names no valid state. */
export function parseUrl(pathname, hash, opts) {
  const parts = pathname.split('/').filter((p) => p && p !== 'index.html')
  if (!parts.length) return { lang: null, route: parseHash(hash, opts) }
  const [lang, mode, ...rest] = parts
  if (!opts.langs.includes(lang)) return { lang: null, route: null }
  if (!mode) return { lang, route: null }
  if (mode === 'tour') return { lang, route: rest.length === 1 ? withLaw(tourRoute(rest[0], opts), hash, opts) : null }
  if (mode === 'explore' && !rest.length) {
    const r = exploreRoute(hash.replace(/^#/, '').split('/').filter(Boolean), opts)
    return { lang, route: r ?? exploreRoute([], opts) }
  }
  if (mode === 'film') return { lang, route: rest.length ? null : { mode } }
  if (mode === 'structures' || mode === 'spreading') {
    const kind = rest[0] ?? opts.kinds[0]
    return { lang, route: rest.length <= 1 && opts.kinds.includes(kind) ? { mode, kind } : null }
  }
  return { lang: null, route: null }
}

export function toPath(lang, r) {
  if (r.mode === 'tour') return `/${lang}/tour/${r.chapter}/${r.law ? `#law-${r.law}` : ''}`
  if (r.mode === 'film') return `/${lang}/film/`
  if (r.mode === 'structures' || r.mode === 'spreading') return `/${lang}/${r.mode}/${r.kind}/`
  return `/${lang}/explore/#${r.model}/${r.metric}`
}

/** Every indexable page: each chapter, Explore, each structure, each spreading page and the film, in each language. */
export const pagePaths = (opts) =>
  opts.langs.flatMap((l) => [
    ...Array.from({ length: opts.chapters }, (_, i) => `/${l}/tour/${i + 1}/`),
    `/${l}/explore/`,
    ...opts.kinds.map((k) => `/${l}/structures/${k}/`),
    ...opts.kinds.map((k) => `/${l}/spreading/${k}/`),
    `/${l}/film/`,
  ])

/** Old links: #tour/3 or #explore/<rule>/<question>. */
export function parseHash(hash, opts) {
  if (!hash.startsWith('#')) return null
  const [mode, ...rest] = hash.slice(1).split('/')
  if (mode === 'tour' && rest.length <= 1) return tourRoute(rest[0] ?? '1', opts)
  if (mode === 'explore' && rest.length <= 2) return exploreRoute(rest, opts)
  return null
}

function tourRoute(s, { chapters }) {
  const chapter = Number(s)
  return /^\d+$/.test(s) && chapter >= 1 && chapter <= chapters ? { mode: 'tour', chapter } : null
}

/** #law-<k> on the last chapter: the page scrolls to that law. */
function withLaw(r, hash, { chapters, laws }) {
  const law = Number(/^#law-(\d+)$/.exec(hash)?.[1])
  return r && r.chapter === chapters && law >= 1 && law <= laws ? { ...r, law } : r
}

function exploreRoute([model = '', metric = ''], { models, metrics }) {
  const r = { mode: 'explore', model: model || models[0], metric: metric || metrics[0] }
  return models.includes(r.model) && metrics.includes(r.metric) ? r : null
}
