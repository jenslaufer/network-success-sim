import { onRing } from './ring.js'
// The comparison table of the structures page: one row per parameter, one column per kind.
// Shared by the app and the prerender.

export const ROWS = ['links', 'mean_degree', 'max_degree', 'clustering', 'distance', 'diameter']
const DIGITS = { mean_degree: 1, clustering: 2, distance: 1 }

/** [{id, label, help, values}] for the kinds in `kinds`; `facts`: kind -> numbers from the core. */
export function tableRows(ui, facts, kinds) {
  return ROWS.map((id) => {
    const d = DIGITS[id] ?? 0
    const fmt = (x) => x.toLocaleString(ui.locale, { minimumFractionDigits: d, maximumFractionDigits: d })
    return { id, ...ui.params[id], values: kinds.map((k) => fmt(facts[k][id])) }
  })
}

/** One fixed-seed network per structure (seed 1, as the prerender's runs): kind -> its numbers. `structure`: the core's builder. */
export function structureFacts(structure, kinds, seed = 1) {
  return Object.fromEntries(kinds.map((k) => [k, JSON.parse(structure(k, seed)).facts]))
}

/**
 * The first `count` links of a structure in the shape NetworkView reads. Dots appear with their
 * first link; in the random network all are there from the start. `ring`: draw on a circle, set
 * in the small world until its first shortcut.
 */
export function drawnPart(kind, data, count, run) {
  const edges = data.edges.slice(0, 2 * count)
  let n = kind === 'random' ? data.n : 0
  for (const id of edges) n = Math.max(n, id + 1)
  const degrees = new Array(n).fill(0)
  for (const id of edges) degrees[id]++
  const ids = Array.from({ length: n }, (_, i) => i)
  // NetworkView labels a hub by arrival only where dots arrive in order (scale-free)
  const g = { run, model: kind === 'scale-free' ? 'ba' : 'er', n, edges, degrees, fitness: ids.map(() => 1), birth: ids }
  return kind === 'small-world' && ringOnly(edges, data.n) ? { ...g, ring: data.n } : g
}

function ringOnly(edges, n) {
  for (let i = 0; i < edges.length; i += 2) if (!onRing(edges[i], edges[i + 1], n)) return false
  return true
}
