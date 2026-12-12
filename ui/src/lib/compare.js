// The compare strip: the last completed result of each rule for the current question,
// held by the app so the visitor need not remember it. One run each; watching, not measuring.
import { fill } from '../content.js'

export function parseNumber(s) {
  const v = parseFloat(String(s ?? '').replace(',', '.'))
  return Number.isFinite(v) ? v : null
}

/** One row's content from a question's everyday text and the live facts. */
export const compareEntry = (everyday, facts) => ({
  text: fill(everyday.compare, facts),
  value: everyday.bar ? parseNumber(facts[everyday.bar]) : null,
})

/**
 * Rows in rule order. `stored`: {model: entry} for this question; `live`: the current rule's
 * entry while it grows. Empty until there are two rows, one of them another rule's result.
 */
export function compareRows(stored, model, live, order) {
  if (!order.some((m) => m !== model && stored[m])) return []
  const rows = order
    .map((m) => {
      const entry = m === model ? (live ?? stored[m]) : stored[m]
      return entry && { model: m, text: entry.text, value: entry.value, current: m === model }
    })
    .filter(Boolean)
  return rows.length > 1 ? rows : []
}

/** The big number above the headline: the compare line's first live number. */
export function heroOf(compare, facts) {
  const hit = /\{(\w+)\}(\s*%)?/.exec(compare)
  const value = hit && facts[hit[1]]
  return value == null ? null : { value, unit: hit[2] ? '%' : '' }
}
