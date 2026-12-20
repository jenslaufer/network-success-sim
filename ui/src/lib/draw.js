// Canvas drawing for the network: colours from the CSS tokens, links, dots, marks, the pinned hub label.

const TOKENS = ['paper', 'ink', 'node', 'adopted', 'untouched', 'link', 'accent', 'quality-low', 'quality-high']

/** The design tokens the canvas needs, read from CSS (`@theme static`). */
export function palette() {
  const css = getComputedStyle(document.documentElement)
  return Object.fromEntries(TOKENS.map((k) => [k, css.getPropertyValue(`--color-${k}`).trim()]))
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Fill for quality t in [0, 1]: light to dark. */
export function qualityScale(color) {
  const [low, high] = [rgb(color['quality-low']), rgb(color['quality-high'])]
  return (t) => `rgb(${low.map((c, i) => Math.round(c + (high[i] - c) * t)).join(',')})`
}

/** Label pinned to the top edge with a hairline down to the dot; below the dot if it sits too high. */
export function pinLabel(ctx, { x, y, r, text, w, h, color }) {
  ctx.font = '600 14px "IBM Plex Sans", system-ui, sans-serif'
  const half = ctx.measureText(text).width / 2
  const tx = Math.min(Math.max(x, half + 8), w - half - 8)
  const above = y - r > 40
  const ty = above ? 20 : Math.min(y + r + 34, h - 8)
  ctx.strokeStyle = color.accent
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.moveTo(x, above ? 26 : y + r)
  ctx.lineTo(x, above ? y - r : ty - 16)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  ctx.strokeStyle = color.paper
  ctx.strokeText(text, tx, ty)
  ctx.fillStyle = color.accent
  ctx.fillText(text, tx, ty)
}

/** Dot radius for k contacts at scale f. */
export const radius = (k, f) => f * (1.1 + 1.05 * Math.sqrt(k))

function line(ctx, P, l) {
  ctx.moveTo(...P(l.source))
  ctx.lineTo(...P(l.target))
}

/**
 * One frame: links, newcomers fading from accent to normal, dots (hubs on top), outlines of the
 * marked dots, the newest and the hovered dot, the hub label. `P` maps a node to screen coordinates.
 * `states` (spreading page): per dot 0 untouched, 1 adopted, 2 seed, 3 chosen start dot (seed fill plus an ink ring); it replaces the dot fill.
 */
export function paintNetwork(ctx, { g, nodes, links, seen, newest, mk, hub, tip, now, f, w, h, reduced, fresh, color, quality, P, states = null }) {
  const newestEdges = new Set(newest.edges)
  ctx.lineCap = 'round'
  // a hairline at most: above 1 px the browser strokes lines as filled shapes, and 1,875 long
  // links (random, scale-free) cost ~64 ms per frame instead of ~5 ms
  ctx.lineWidth = Math.min(0.75 * f, 1)
  ctx.strokeStyle = color.link
  ctx.beginPath()
  for (const l of links) line(ctx, P, l)
  ctx.stroke()
  // newcomers fade from accent to normal; the newest stays marked
  ctx.strokeStyle = color.accent
  if (!reduced) {
    for (const l of links) {
      const age = now - seen.get(l.key)
      if (age >= fresh || newestEdges.has(l.key)) continue
      ctx.globalAlpha = 1 - age / fresh
      ctx.lineWidth = 1.4 * f
      ctx.beginPath()
      line(ctx, P, l)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.lineWidth = 1.8 * f
  ctx.beginPath()
  for (const l of links) if (newestEdges.has(l.key) || (tip != null && (l.source.id === tip || l.target.id === tip))) line(ctx, P, l)
  ctx.stroke()

  const order = nodes.map((n) => n.id).sort((a, b) => g.degrees[a] - g.degrees[b]) // hubs on top
  ctx.lineWidth = 0.75 * f
  ctx.strokeStyle = color.paper
  for (const id of order) {
    const [x, y] = P(nodes[id])
    ctx.beginPath()
    ctx.arc(x, y, radius(g.degrees[id], f), 0, 2 * Math.PI)
    ctx.fillStyle = states ? [color.untouched, color.adopted, color.accent, color.accent][states[id]] : g.model === 'fitness' ? quality(g.fitness[id]) : color.node
    ctx.fill()
    ctx.stroke()
  }
  ctx.lineWidth = 1.25 * f
  ctx.strokeStyle = color.ink
  const outline = states ? [...mk.outline, states.indexOf(3)].filter((id) => id >= 0) : mk.outline
  for (const id of outline) {
    const [x, y] = P(nodes[id])
    ctx.beginPath()
    ctx.arc(x, y, radius(g.degrees[id], f) + 2.5 * f, 0, 2 * Math.PI)
    ctx.stroke()
  }
  for (const id of [newest.node, tip]) {
    if (id == null || !nodes[id]) continue
    const [x, y] = P(nodes[id])
    const r = radius(g.degrees[id], f)
    ctx.fillStyle = color.accent
    ctx.globalAlpha = 0.14
    ctx.beginPath()
    ctx.arc(x, y, r + 5 * f, 0, 2 * Math.PI)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fill()
  }
  if (hub != null) {
    const [x, y] = P(nodes[mk.hub])
    pinLabel(ctx, { x, y, r: radius(g.degrees[mk.hub], f) + 2.5 * f, text: hub, w, h, color })
  }
}
