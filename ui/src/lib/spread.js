// Pure helpers for the spreading page (see composables/useSpread.js).

/** Per dot: 0 untouched, 1 adopted by `round`, 2 seed, 3 the chosen start dot (the core lists it first). */
export function dotStates(adoptedAt, seeds, round) {
  const s = Uint8Array.from(adoptedAt, (a) => (a >= 0 && a <= round ? 1 : 0))
  for (const id of seeds) s[id] = 2
  if (seeds.length) s[seeds[0]] = 3
  return s
}

/** Running total of adopters per round. */
export function cumulative(perRound) {
  let sum = 0
  return perRound.map((x) => (sum += x))
}

/** Reach as the report counts it: adopters beyond the seeds, over the dots beyond the seeds. 0..1 */
export function reachShare(perRound, n) {
  const seeds = perRound[0]
  const outside = n - seeds
  return outside > 0 ? (perRound.reduce((a, b) => a + b, 0) - seeds) / outside : 0
}

/** The chart's line: per round the share of dots beyond the seeds that adopted, 0..100. `curve` is cumulative. */
export function reachCurve(curve, n) {
  const seeds = curve[0] ?? 0
  return curve.map((c, round) => ({ round, share: n > seeds ? (100 * (c - seeds)) / (n - seeds) : 0 }))
}

/** Seconds per round: 0.6, less on long runs so the whole run plays in at most 15 s. */
export const roundSeconds = (lastRound) => Math.min(0.6, 15 / Math.max(lastRound, 1))

/** The legend line of a run, in the page's language: structure, p, θ, d, where it started. */
export function runLabel(run, { kinds, roles, ui }) {
  const seed = run.seed.role ? roles[run.seed.role] : `${ui.dot} ${run.seed.dot + 1}` // dots count from 1, as in the tooltip
  return `${kinds.find((k) => k.id === run.kind).name} · p ${Math.round(run.p * 100)}\u00a0% · θ ${run.theta} · d ${run.d} · ${seed}`
}

/** Newest run first, at most `max` kept. */
export const addRun = (history, run, max = 6) => [run, ...history].slice(0, max)

/** The start dot's character: contacts, its rank if among the top half (rounded up, at least 1 %), the network's mean. */
export function startInfo(degrees, dot, ui) {
  const k = degrees[dot]
  const top = Math.ceil((100 * degrees.filter((x) => x >= k).length) / degrees.length)
  const mean = new Intl.NumberFormat(ui.locale, { maximumFractionDigits: 1 }).format(degrees.reduce((a, b) => a + b, 0) / degrees.length)
  const parts = [`${ui.seedFrom}: ${k} ${k === 1 ? ui.contact : ui.contacts}`]
  if (top <= 50) parts.push(`${ui.top} ${top}\u00a0%`)
  return [...parts, `${ui.mean} ${mean}`].join(' · ')
}
