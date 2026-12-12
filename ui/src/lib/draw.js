// Canvas helpers for the network: colours from the CSS tokens, the pinned hub label.

const TOKENS = ['paper', 'ink', 'node', 'link', 'accent', 'quality-low', 'quality-high']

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
