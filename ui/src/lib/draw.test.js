import { expect, test } from 'vitest'
import { paintNetwork } from './draw.js'

/** A 2D context that records the line width of every stroke. */
function recorder() {
  const widths = []
  const ctx = new Proxy({ lineWidth: 1 }, {
    get: (t, k) => (k in t ? t[k] : k === 'stroke' ? () => widths.push(t.lineWidth) : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  })
  return { ctx, widths }
}

// Above 1 px the browser strokes lines as filled shapes: 1,875 long links took ~64 ms per
// frame instead of ~5 ms, and the structures page stuttered. The base layer stays a hairline.
test('the links are never drawn wider than 1 px, however large the screen', () => {
  const nodes = [{ id: 0, x: 0, y: 0 }, { id: 1, x: 10, y: 10 }]
  for (const f of [1, 1.6]) {
    const { ctx, widths } = recorder()
    paintNetwork(ctx, {
      g: { degrees: [1, 1], model: 'ba', fitness: [1, 1] },
      nodes,
      links: [{ source: nodes[0], target: nodes[1], key: '0-1' }],
      seen: new Map([['0-1', -Infinity]]),
      newest: { node: null, edges: [] },
      mk: { outline: new Set(), hub: null },
      hub: null, tip: null, now: 0, f, w: 100, h: 100, reduced: true, fresh: 600,
      color: {}, quality: () => '', P: (n) => [n.x, n.y],
    })
    expect(widths[0], `f ${f}`).toBeLessThanOrEqual(1)
  }
})

// Spreading page: seed = accent, adopted = adopted tone, untouched = a light tone, so the wave shows.
test('with states, seed dots fill accent, adopted dots the adopted tone and untouched the untouched tone', () => {
  const fills = []
  const ctx = new Proxy({ lineWidth: 1, fillStyle: '' }, {
    get: (t, k) => (k in t ? t[k] : k === 'fill' ? () => fills.push(t.fillStyle) : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  })
  const nodes = [0, 1, 2].map((id) => ({ id, x: id * 10, y: 0 }))
  paintNetwork(ctx, {
    g: { degrees: [1, 1, 1], model: 'er', fitness: [1, 1, 1] },
    nodes, links: [], seen: new Map(), newest: { node: null, edges: [] }, mk: { outline: new Set(), hub: null },
    hub: null, tip: null, now: 0, f: 1, w: 100, h: 100, reduced: true, fresh: 600, states: Uint8Array.of(2, 1, 0),
    color: { accent: 'A', ink: 'I', adopted: 'D', node: 'N', untouched: 'U' }, quality: () => '', P: (n) => [n.x, n.y],
  })
  expect(fills).toEqual(['A', 'D', 'U']) // equal degrees keep the id order
})

// Reached and not yet reached must part at a glance, also without colour vision: a lightness step.
test('adopted and untouched tones differ in contrast by at least 4.5:1', async () => {
  const { readFileSync } = await import('node:fs')
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8')
  const tok = (k) => css.match(new RegExp(`--color-${k}:\\s*(#[0-9a-f]{6})`, 'i'))[1]
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [a, b] = [lum(tok('adopted')), lum(tok('untouched'))].sort((x, y) => y - x)
  expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(4.5)
})

// The chosen start dot fills accent like the other seeds and carries an ink ring, so it parts from its friends.
test('the chosen start dot (state 3) fills accent and gets an ink ring', () => {
  const fills = []
  const rings = []
  const ctx = new Proxy({ lineWidth: 1, fillStyle: '', strokeStyle: '' }, {
    get: (t, k) => (k in t ? t[k] : k === 'fill' ? () => fills.push(t.fillStyle) : k === 'stroke' ? () => rings.push(t.strokeStyle) : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  })
  const nodes = [0, 1].map((id) => ({ id, x: id * 10, y: 0 }))
  paintNetwork(ctx, {
    g: { degrees: [1, 1], model: 'er', fitness: [1, 1] },
    nodes, links: [], seen: new Map(), newest: { node: null, edges: [] }, mk: { outline: new Set(), hub: null },
    hub: null, tip: null, now: 0, f: 1, w: 100, h: 100, reduced: true, fresh: 600, states: Uint8Array.of(3, 2),
    color: { accent: 'A', ink: 'I', adopted: 'D', node: 'N', untouched: 'U', paper: 'P', link: 'L' }, quality: () => '', P: (n) => [n.x, n.y],
  })
  expect(fills).toEqual(['A', 'A'])
  expect(rings.filter((c) => c === 'I')).toHaveLength(1) // one ring, around the chosen dot only
})
