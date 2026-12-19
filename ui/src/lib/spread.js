// Pure helpers for the spreading page (see composables/useSpread.js).

/** Per dot: 0 untouched, 1 adopted by `round`, 2 seed. */
export function dotStates(adoptedAt, seeds, round) {
  const s = Uint8Array.from(adoptedAt, (a) => (a >= 0 && a <= round ? 1 : 0))
  for (const id of seeds) s[id] = 2
  return s
}

/** Running total of adopters per round. */
export function cumulative(perRound) {
  let sum = 0
  return perRound.map((x) => (sum += x))
}

/** The legend line of a run, in the page's language: structure, p, θ, d, where it started. */
export function runLabel(run, { kinds, roles, ui }) {
  const seed = run.seed.role ? roles[run.seed.role] : `${ui.dot} ${run.seed.dot + 1}` // dots count from 1, as in the tooltip
  return `${kinds.find((k) => k.id === run.kind).name} · p ${Math.round(run.p * 100)}\u00a0% · θ ${run.theta} · d ${run.d} · ${seed}`
}

/** Newest run first, at most `max` kept. */
export const addRun = (history, run, max = 6) => [run, ...history].slice(0, max)
