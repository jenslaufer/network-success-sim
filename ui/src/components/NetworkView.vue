<script setup>
// The growing network on a canvas, d3-force layout. Size = contacts; fill = one blue, or quality
// in "Quality + timing". Accent = look here: newcomers and their links, the pinned hub label.
import { linkKey } from '../lib/links.js'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { forceSimulation, forceLink, forceManyBody, forceX, forceY } from 'd3-force'
import { format } from '../content.js'
import { hubLabel, marks } from '../lib/marks.js'
import { centring, fitView } from '../lib/fit.js'
import { paintNetwork, palette, qualityScale } from '../lib/draw.js'
import { needsDraw, settled } from '../lib/frames.js'
import { ringBounds, ringPosition } from '../lib/ring.js'

const props = defineProps({ graph: Object, mark: String, complete: Boolean, ui: Object, label: String })
const canvas = ref(null)
const box = ref(null)
const tip = ref(null) // { id, x, y, touch }

const FRESH_MS = 600
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const color = palette()
const quality = qualityScale(color)

let nodes = []
let links = []
let run = null
let seen = new Map() // edge key -> time first drawn
let newest = { node: null, edges: [] }
let view = { sx: 1, sy: 1, x: 0, y: 0 } // world -> screen: (sx·x + x, sy·y + y)
let box0 = [0, 0] // box size the centring forces were shaped for
let mk = { outline: new Set(), hub: null }
// a frame is drawn only when something changed (lib/frames.js)
let dirty = true
let fadingUntil = 0 // newest link still fading until then
let easing = true // the view still eases towards its fit
const layout = forceSimulation()
  .force('link', forceLink().distance(18))
  .force('charge', forceManyBody().strength(-35).distanceMax(250))
  .force('x', forceX().strength(0.04))
  .force('y', forceY().strength(0.04))
  .alphaDecay(0.01)
  .stop() // ticked by our own frame loop, which also draws the fading newcomers

function sync(g) {
  const now = performance.now()
  if (g.run !== run) {
    run = g.run
    nodes = []
    seen = new Map()
    newest = { node: null, edges: [] }
    tip.value = null
  }
  const e = g.edges
  const anchor = new Map() // newcomer -> a neighbour that already has a position
  const fresh = []
  for (let i = 0; i < e.length; i += 2) {
    const [u, v] = [e[i], e[i + 1]]
    if (v >= nodes.length && u < nodes.length && !anchor.has(v)) anchor.set(v, nodes[u])
    const key = linkKey(u, v)
    if (!seen.has(key)) {
      seen.set(key, nodes.length ? now : -Infinity) // the seed is not news
      if (nodes.length) fresh.push(key)
    }
  }
  const spread = 12 * Math.sqrt(g.n)
  for (let id = nodes.length; id < g.n; id++) {
    if (g.ring) {
      // fixed on the ring: the layout leaves it there
      const p = ringPosition(id, g.ring)
      nodes.push({ id, x: p.x, y: p.y, fx: p.x, fy: p.y })
      continue
    }
    const a = anchor.get(id)
    const r = a ? 8 : spread * Math.sqrt(Math.random())
    const t = Math.random() * 2 * Math.PI
    nodes.push({ id, x: (a?.x ?? 0) + r * Math.cos(t), y: (a?.y ?? 0) + r * Math.sin(t) })
  }
  // the small world's first shortcut lets the ring go: from here the same layout as the others
  if (!g.ring && nodes[0]?.fx != null) for (const n of nodes) n.fx = n.fy = null
  links = []
  for (let i = 0; i < e.length; i += 2) links.push({ source: nodes[e[i]], target: nodes[e[i + 1]], key: linkKey(e[i], e[i + 1]) })
  // newest: the last newcomer and its links; in pure chance the last links drawn
  if (fresh.length) {
    const growing = g.model !== 'er'
    const node = growing ? g.n - 1 : null
    newest = { node, edges: growing ? links.filter((l) => l.source.id === node || l.target.id === node).map((l) => l.key) : fresh.slice(-1) }
    fadingUntil = now + FRESH_MS
  }
  dirty = true
  layout.nodes(nodes)
  layout.force('link').links(links)
  layout.alpha(g.ring ? 0 : Math.max(layout.alpha(), 0.25))
  mk = props.complete ? marks(props.mark, g.degrees) : { outline: new Set(), hub: null }
}

function bounds() {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const n of nodes) {
    x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x)
    y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y)
  }
  return { x0, y0, x1, y1 }
}

const scale = () => Math.min(1.6, Math.max(1, Math.min(box.value.clientWidth, box.value.clientHeight) / 320))

/** Fill the box: shape the cloud like it, then fit; ease so growth and resizes do not jump. */
function fit(w, h, f) {
  if (!nodes.length) return
  const ring = props.graph.ring
  if (!ring && (w !== box0[0] || h !== box0[1])) {
    box0 = [w, h]
    const k = centring(w, h)
    layout.force('x').strength(k.x)
    layout.force('y').strength(k.y)
    layout.alpha(Math.max(layout.alpha(), 0.3))
  }
  const target = fitView(ring ? ringBounds(ring) : bounds(), w, h, { pad: 14 * f, top: 28, stretch: ring ? 1 : 1.25 })
  for (const k of ['sx', 'sy', 'x', 'y']) view[k] = reduced ? target[k] : view[k] + (target[k] - view[k]) * 0.15
  easing = !settled(view, target)
}

function draw(now) {
  const c = canvas.value
  const g = props.graph
  if (!c || !g?.degrees) return
  const dpr = window.devicePixelRatio || 1
  const [w, h] = [box.value.clientWidth, box.value.clientHeight]
  if (c.width !== w * dpr || c.height !== h * dpr) [c.width, c.height] = [w * dpr, h * dpr]
  const f = scale()
  fit(w, h, f)
  const ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const hub = mk.hub == null ? null : hubLabel(props.ui, g.model, { id: mk.hub, degree: g.degrees[mk.hub], fitness: g.fitness[mk.hub] })
  paintNetwork(ctx, { g, nodes, links, seen, newest, mk, hub, tip: tip.value?.id, now, f, w, h, reduced, fresh: FRESH_MS, color, quality, P: (n) => [view.sx * n.x + view.x, view.sy * n.y + view.y] })
  dirty = false
}

function pick(ev) {
  const r = box.value.getBoundingClientRect()
  const [sx, sy] = [ev.clientX - r.left, ev.clientY - r.top]
  const n = layout.find((sx - view.x) / view.sx, (sy - view.y) / view.sy, 14 / Math.min(view.sx, view.sy))
  tip.value = n ? { id: n.id, x: sx, y: sy, touch: ev.pointerType !== 'mouse' } : null
  clearTimeout(dismiss)
  if (tip.value?.touch) dismiss = setTimeout(() => (tip.value = null), 4000)
}
let dismiss
const leave = (ev) => ev.pointerType === 'mouse' && (tip.value = null)

let frame
function loop(now) {
  const moving = layout.alpha() > layout.alphaMin()
  if (moving) layout.tick()
  if (needsDraw({ moving, dirty, fadingUntil, now, easing })) draw(now)
  frame = requestAnimationFrame(loop)
}
const redraw = () => (dirty = true)

watch(() => props.graph, (g) => g?.degrees && sync(g))
watch(
  () => [props.complete, props.mark],
  () => {
    if (props.graph?.degrees) mk = props.complete ? marks(props.mark, props.graph.degrees) : { outline: new Set(), hub: null }
    redraw()
  },
  { immediate: true },
)
watch([tip, () => props.ui], redraw) // hover outline, hub label language
let resize
onMounted(() => {
  if (props.graph?.degrees) sync(props.graph)
  resize = new ResizeObserver(redraw)
  resize.observe(box.value)
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  resize?.disconnect()
  cancelAnimationFrame(frame)
  clearTimeout(dismiss)
  layout.stop()
})
</script>

<template>
  <div ref="box" class="relative h-full w-full touch-pan-y select-none">
    <canvas ref="canvas" role="img" :aria-label="label" class="absolute inset-0 h-full w-full" @pointermove="(e) => e.pointerType === 'mouse' && pick(e)" @click="pick" @pointerleave="leave" />
    <p
      v-if="tip && graph?.degrees"
      class="tnum pointer-events-none absolute z-10 bg-ink px-3 py-1 text-note text-paper"
      :class="tip.touch ? 'left-2 top-2' : ''"
      :style="tip.touch ? null : { left: `${Math.min(tip.x + 16, (box?.clientWidth ?? 300) - 260)}px`, top: `${tip.y + 16}px` }"
    >
      <span class="font-semibold">{{ graph.model === 'er' ? `${ui.dot} ${tip.id + 1}` : `${ui.arrivedNo[0].toUpperCase()}${ui.arrivedNo.slice(1)} ${tip.id + 1}` }}</span>
      · {{ graph.degrees[tip.id] }} {{ ui.contacts }}
      <template v-if="graph.model === 'fitness'"> · {{ ui.quality }} {{ format(ui.locale, graph.fitness[tip.id]) }}</template>
    </p>
  </div>
</template>
