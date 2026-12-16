// The small world drawn as Watts & Strogatz drew it: its dots fixed on a circle in ring order
// while the ring is drawn; the first shortcut lets them go into the free layout of the others.

const REACH = 3 // ring links reach this many dots to each side: K / 2, K = 6 in src/structures.rs

const SPACING = 6 // world units between ring neighbours
const radius = (n) => (n * SPACING) / (2 * Math.PI)

/** Position of dot `id` on the ring of `n` dots, clockwise from the top. */
export function ringPosition(id, n) {
  const t = (2 * Math.PI * id) / n - Math.PI / 2
  return { x: radius(n) * Math.cos(t), y: radius(n) * Math.sin(t) }
}

/** Bounds of the whole ring, so the view does not zoom while the ring is still drawn. */
export function ringBounds(n) {
  const r = radius(n)
  return { x0: -r, y0: -r, x1: r, y1: r }
}

/** Whether u–v is a ring link of the ring of `n` dots (and not a shortcut). */
export function onRing(u, v, n) {
  const d = Math.abs(u - v)
  return Math.min(d, n - d) <= REACH
}
