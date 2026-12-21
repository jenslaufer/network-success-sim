// Fitting the force layout to its box. The layout is shaped like the box by its centring forces;
// the view then scales it uniformly and stretches the shorter side a little to fill the rest.

/**
 * World -> screen transform: screen = (sx·x + x, sy·y + y). `pad`: margin in px; `top`: px kept
 * free above (hub label); `stretch`: max ratio between the two scales; `max`: zoom cap.
 */
export function fitView({ x0, y0, x1, y1 }, w, h, { pad = 16, top = 0, stretch = 1.25, max = 4 } = {}) {
  const [bw, bh] = [Math.max(x1 - x0, 1e-6), Math.max(y1 - y0, 1e-6)]
  const [aw, ah] = [Math.max(w - 2 * pad, 1), Math.max(h - top - 2 * pad, 1)]
  const s = Math.min(aw / bw, ah / bh, max)
  const sx = Math.min(aw / bw, s * stretch, max)
  const sy = Math.min(ah / bh, s * stretch, max)
  return { sx, sy, x: w / 2 - (sx * (x0 + x1)) / 2, y: top + pad + ah / 2 - (sy * (y0 + y1)) / 2 }
}

/** Centring force strengths whose ratio makes the cloud about as wide as the box (aspect ≤ 2.5). */
export function centring(w, h, base = 0.04) {
  const a = Math.min(Math.max(w / Math.max(h, 1), 0.4), 2.5)
  return { x: base / a, y: base * a }
}

/** The view one frame closer to `target`: all the way when `snap` (a new run, reduced motion), else 15 %, so growth and resizes do not jump. */
export function easeView(view, target, snap) {
  if (snap) return { ...target }
  return Object.fromEntries(['sx', 'sy', 'x', 'y'].map((k) => [k, view[k] + (target[k] - view[k]) * 0.15]))
}
