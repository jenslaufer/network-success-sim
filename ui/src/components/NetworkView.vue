<script setup>
// The growing network: d3-force layout on a canvas. Size = contacts; shade = contacts,
// or fitness in the fitness model. Hover (or tap) shows a node and its links.
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { forceSimulation, forceLink, forceManyBody, forceX, forceY } from 'd3-force'
import { format } from '../content.js'

const props = defineProps({ graph: Object, ui: Object })
const canvas = ref(null)
const box = ref(null)
const hover = ref(null) // { id, x, y } in CSS pixels

let nodes = []
let links = []
let model = null
let view = { s: 1, x: 0, y: 0 } // world -> screen: s * p + (x, y)
const layout = forceSimulation()
  .force('link', forceLink().distance(18))
  .force('charge', forceManyBody().strength(-35).distanceMax(250))
  .force('x', forceX().strength(0.04))
  .force('y', forceY().strength(0.04))
  .alphaDecay(0.01)
  .on('tick', draw)

function sync(g) {
  if (g.model !== model || g.n < nodes.length) {
    nodes = []
    model = g.model
  }
  const e = g.edges
  const anchor = new Map() // new node -> a neighbour that already has a position
  for (let i = 0; i < e.length; i += 2) {
    const [u, v] = [e[i], e[i + 1]]
    if (v >= nodes.length && u < nodes.length && !anchor.has(v)) anchor.set(v, nodes[u])
  }
  const spread = 12 * Math.sqrt(g.n)
  for (let id = nodes.length; id < g.n; id++) {
    const a = anchor.get(id)
    const r = a ? 8 : spread * Math.sqrt(Math.random())
    const t = Math.random() * 2 * Math.PI
    nodes.push({ id, x: (a?.x ?? 0) + r * Math.cos(t), y: (a?.y ?? 0) + r * Math.sin(t) })
  }
  links = []
  for (let i = 0; i < e.length; i += 2) links.push({ source: nodes[e[i]], target: nodes[e[i + 1]] })
  layout.nodes(nodes)
  layout.force('link').links(links)
  layout.alpha(Math.max(layout.alpha(), 0.25)).restart()
}

const LIGHT = [0x84, 0xb9, 0xf3]
const DARK = [0x0e, 0x3d, 0x7e]
const shade = (t) => `rgb(${LIGHT.map((c, i) => Math.round(c + (DARK[i] - c) * t)).join(',')})`
const radius = (k) => 2 + 1.3 * Math.sqrt(k)

/** Keep the whole network in view; ease towards the target so growth does not jump. */
function fit(w, h) {
  if (!nodes.length) return
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const n of nodes) {
    x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x)
    y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y)
  }
  const s = Math.min(w / (x1 - x0 + 60), h / (y1 - y0 + 60), 4)
  const target = { s, x: w / 2 - s * (x0 + x1) / 2, y: h / 2 - s * (y0 + y1) / 2 }
  for (const k of ['s', 'x', 'y']) view[k] += (target[k] - view[k]) * 0.15
}

function draw() {
  const c = canvas.value
  const g = props.graph
  if (!c || !g) return
  const dpr = window.devicePixelRatio || 1
  const [w, h] = [box.value.clientWidth, box.value.clientHeight]
  if (c.width !== w * dpr || c.height !== h * dpr) {
    c.width = w * dpr
    c.height = h * dpr
  }
  fit(w, h)
  const ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const P = (n) => [view.s * n.x + view.x, view.s * n.y + view.y]
  const hid = hover.value?.id
  ctx.lineWidth = 0.6
  ctx.strokeStyle = hid == null ? 'rgba(110,110,110,0.28)' : 'rgba(110,110,110,0.12)'
  ctx.beginPath()
  for (const l of links) {
    ctx.moveTo(...P(l.source))
    ctx.lineTo(...P(l.target))
  }
  ctx.stroke()
  if (hid != null) {
    ctx.lineWidth = 1.4
    ctx.strokeStyle = 'rgba(244,114,48,0.9)'
    ctx.beginPath()
    for (const l of links) {
      if (l.source.id !== hid && l.target.id !== hid) continue
      ctx.moveTo(...P(l.source))
      ctx.lineTo(...P(l.target))
    }
    ctx.stroke()
  }
  const kmax = Math.max(2, ...g.degrees)
  const order = nodes.map((n) => n.id).sort((a, b) => g.degrees[a] - g.degrees[b]) // hubs on top
  for (const id of order) {
    const k = g.degrees[id]
    const t = g.model === 'fitness' ? g.fitness[id] : Math.log(Math.max(k, 1)) / Math.log(kmax)
    const [x, y] = P(nodes[id])
    ctx.beginPath()
    ctx.arc(x, y, radius(k), 0, 2 * Math.PI)
    ctx.fillStyle = shade(Math.min(1, Math.max(0, t)))
    ctx.fill()
    ctx.lineWidth = id === hid ? 2.5 : 1
    ctx.strokeStyle = id === hid ? '#f47230' : 'white'
    ctx.stroke()
  }
}

function pick(ev) {
  const r = box.value.getBoundingClientRect()
  const [sx, sy] = [ev.clientX - r.left, ev.clientY - r.top]
  const n = layout.find((sx - view.x) / view.s, (sy - view.y) / view.s, 14 / view.s)
  hover.value = n ? { id: n.id, x: sx, y: sy } : null
  draw()
}

watch(() => props.graph, (g) => g && sync(g))
let resize
onMounted(() => {
  resize = new ResizeObserver(draw)
  resize.observe(box.value)
  if (props.graph) sync(props.graph)
})
onBeforeUnmount(() => {
  layout.stop()
  resize?.disconnect()
})
</script>

<template>
  <div ref="box" class="relative h-full w-full touch-none select-none">
    <canvas ref="canvas" class="absolute inset-0 h-full w-full" @pointermove="pick" @pointerdown="pick" @pointerleave="hover = null; draw()" />
    <div
      v-if="hover && graph"
      class="pointer-events-none absolute z-10 rounded-md bg-stone-900/90 px-3 py-2 text-xs leading-5 text-white shadow-lg"
      :style="{ left: `${Math.min(hover.x + 14, (box?.clientWidth ?? 300) - 190)}px`, top: `${hover.y + 14}px` }"
    >
      <div class="font-semibold">{{ ui.node }} {{ hover.id + 1 }}</div>
      <div>{{ ui.arrived }} {{ graph.birth[hover.id] }}</div>
      <div>{{ graph.degrees[hover.id] }} {{ ui.contacts }}</div>
      <div v-if="graph.model === 'fitness'">{{ ui.fitness }} {{ format(ui.locale, graph.fitness[hover.id]) }}</div>
    </div>
  </div>
</template>
