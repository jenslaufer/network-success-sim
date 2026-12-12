// The URL hash names the state, so it can be linked and the browser's Back button works:
// #tour/3 (chapters 1-based) or #explore/<rule>/<question>.
export function parseHash(hash, { chapters, models, metrics }) {
  if (!hash.startsWith('#')) return null
  const [mode, ...rest] = hash.slice(1).split('/')
  if (mode === 'tour' && rest.length <= 1) {
    const chapter = rest.length ? Number(rest[0]) : 1
    return Number.isInteger(chapter) && chapter >= 1 && chapter <= chapters ? { mode, chapter } : null
  }
  if (mode === 'explore' && rest.length <= 2) {
    const [model = models[0], metric = metrics[0]] = rest
    return models.includes(model) && metrics.includes(metric) ? { mode, model, metric } : null
  }
  return null
}

export const toHash = (r) => (r.mode === 'tour' ? `#tour/${r.chapter}` : `#explore/${r.model}/${r.metric}`)
