// What the network outlines once complete. Dot ids are arrival order, so a tie goes to the
// lower id, the older dot (the same rule as `facts` in src/explain.rs).
import { format } from '../content.js'

const byDegree = (degrees) => degrees.map((_, i) => i).sort((a, b) => degrees[b] - degrees[a] || a - b)

export const hubOf = (degrees) => (degrees.length ? byDegree(degrees)[0] : null)

/** The top `frac` of dots by contacts, rounded up, at least one (as metrics::top_share). */
export function topIds(degrees, frac = 0.05) {
  if (!degrees.length) return new Set()
  return new Set(byDegree(degrees).slice(0, Math.max(1, Math.ceil(degrees.length * frac))))
}

/** kind: none | top5 | hub. top5 outlines the top 5 % and labels the hub; hub outlines only the hub. */
export function marks(kind, degrees) {
  if (kind === 'top5') return { outline: topIds(degrees), hub: hubOf(degrees) }
  if (kind === 'hub') {
    const hub = hubOf(degrees)
    return { outline: new Set(hub === null ? [] : [hub]), hub }
  }
  return { outline: new Set(), hub: null }
}

/** Pinned label on the biggest hub. Pure chance has no arrival order, only contacts. */
export function hubLabel(ui, model, { id, degree, fitness }) {
  if (model === 'er') return `${ui.biggest}: ${degree} ${ui.contacts}`
  const base = `${ui.biggest}: ${ui.arrivedNo} ${id + 1}`
  return model === 'fitness' ? `${base} · ${ui.quality} ${format(ui.locale, fitness)}` : base
}
