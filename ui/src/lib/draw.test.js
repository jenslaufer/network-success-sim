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

// Spreading page: seed = accent, adopted = adopted tone, untouched = node.
test('with states, seed dots fill accent, adopted dots the adopted tone and untouched node', () => {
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
    color: { accent: 'A', ink: 'I', adopted: 'D', node: 'N' }, quality: () => '', P: (n) => [n.x, n.y],
  })
  expect(fills).toEqual(['A', 'D', 'N']) // equal degrees keep the id order
})
