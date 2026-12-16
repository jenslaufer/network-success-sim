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
