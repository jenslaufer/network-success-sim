<script setup>
// The growing network on a canvas, d3-force layout. Size = contacts; fill = one blue, or quality
// in "Quality + timing". Accent = look here: newcomers and their links, the pinned hub label.
import { linkKey } from '../lib/links.js'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { forceSimulation, forceLink, forceManyBody, forceX, forceY } from 'd3-force'
import { format } from '../content.js'
import { hubLabel, marks } from '../lib/marks.js'
import { centring, fitView } from '../lib/fit.js'
import { palette, pinLabel, qualityScale } from '../lib/draw.js'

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
    const a = anchor.get(id)
    const r = a ? 8 : spread * Math.sqrt(Math.random())
    const t = Math.random() * 2 * Math.PI
    nodes.push({ id, x: (a?.x ?? 0) + r * Math.cos(t), y: (a?.y ?? 0) + r * Math.sin(t) })
  }
  links = []
  for (let i = 0; i < e.length; i += 2) links.push({ source: nodes[e[i]], target: nodes[e[i + 1]], key: linkKey(e[i], e[i + 1]) })
  // newest: the last newcomer and its links; in pure chance the last links drawn
  if (fresh.length) {
    const growing = g.model !== 'er'
    const node = growing ? g.n - 1 : null
    newest = { node, edges: growing ? links.filter((l) => l.source.id === node || l.target.id === node).map((l) => l.key) : fresh.slice(-1) }
  }
  layout.nodes(nodes)
  layout.force('link').links(links)
  layout.alpha(Math.max(layout.alpha(), 0.25))
  mk = props.complete ? marks(props.mark, g.degrees) : { outline: new Set(), hub: null }
}

const scale = () => Math.min(1.6, Math.max(1, Math.min(box.value.clientWidth, box.value.clientHeight) / 320))
const radius = (k, f) => f * (1.1 + 1.05 * Math.sqrt(k))

/** Fill the box: shape the cloud like it, then fit; ease so growth and resizes do not jump. */
function fit(w, h, f) {
  if (!nodes.length) return
  if (w !== box0[0] || h !== box0[1]) {
    box0 = [w, h]
    const k = centring(w, h)
    layout.force('x').strength(k.x)
    layout.force('y').strength(k.y)
    layout.alpha(Math.max(layout.alpha(), 0.3))
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const n of nodes) {
    x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x)
    y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y)
  }
  const target = fitView({ x0, y0, x1, y1 }, w, h, { pad: 14 * f, top: 28 })
  for (const k of ['sx', 'sy', 'x', 'y']) view[k] = reduced ? target[k] : view[k] + (target[k] - view[k]) * 0.15
}

function line(ctx, P, l) {
  ctx.moveTo(...P(l.source))
  ctx.lineTo(...P(l.target))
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
  const P = (n) => [view.sx * n.x + view.x, view.sy * n.y + view.y]
  const tid = tip.value?.id
  const newestEdges = new Set(newest.edges)
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.75 * f
  ctx.strokeStyle = color.link
  ctx.beginPath()
  for (const l of links) line(ctx, P, l)
  ctx.stroke()
  // newcomers fade from accent to normal; the newest stays marked
  ctx.strokeStyle = color.accent
  if (!reduced) {
    for (const l of links) {
      const age = now - seen.get(l.key)
      if (age >= FRESH_MS || newestEdges.has(l.key)) continue
      ctx.globalAlpha = 1 - age / FRESH_MS
      ctx.lineWidth = 1.4 * f
      ctx.beginPath()
      line(ctx, P, l)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.lineWidth = 1.8 * f
  ctx.beginPath()
  for (const l of links) if (newestEdges.has(l.key) || (tid != null && (l.source.id === tid || l.target.id === tid))) line(ctx, P, l)
  ctx.stroke()

  const order = nodes.map((n) => n.id).sort((a, b) => g.degrees[a] - g.degrees[b]) // hubs on top
  ctx.lineWidth = 0.75 * f
  ctx.strokeStyle = color.paper
  for (const id of order) {
    const [x, y] = P(nodes[id])
    ctx.beginPath()
    ctx.arc(x, y, radius(g.degrees[id], f), 0, 2 * Math.PI)
    ctx.fillStyle = g.model === 'fitness' ? quality(g.fitness[id]) : color.node
    ctx.fill()
    ctx.stroke()
  }
  ctx.lineWidth = 1.25 * f
  ctx.strokeStyle = color.ink
  for (const id of mk.outline) {
    const [x, y] = P(nodes[id])
    ctx.beginPath()
    ctx.arc(x, y, radius(g.degrees[id], f) + 2.5 * f, 0, 2 * Math.PI)
    ctx.stroke()
  }
  for (const id of [newest.node, tid]) {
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
  if (mk.hub != null) drawHubLabel(ctx, P, g, w, f)
}

function drawHubLabel(ctx, P, g, w, f) {
  const id = mk.hub
  const [x, y] = P(nodes[id])
  const text = hubLabel(props.ui, g.model, { id, degree: g.degrees[id], fitness: g.fitness[id] })
  pinLabel(ctx, { x, y, r: radius(g.degrees[id], f) + 2.5 * f, text, w, h: box.value.clientHeight, color })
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
  if (layout.alpha() > layout.alphaMin()) layout.tick()
  draw(now)
  frame = requestAnimationFrame(loop)
}

watch(() => props.graph, (g) => g?.degrees && sync(g))
watch(() => [props.complete, props.mark], () => props.graph?.degrees && (mk = props.complete ? marks(props.mark, props.graph.degrees) : { outline: new Set(), hub: null }))
onMounted(() => {
  if (props.graph?.degrees) sync(props.graph)
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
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
