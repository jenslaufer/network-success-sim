<script setup>
// One scene's picture on the 1920×1080 stage (layout px): one run per panel as a network or a who-told-whom tree,
// 200 runs as dots (luck), or the reality cards while the voice speaks about a study. Driven only by `offset`,
// so pause, back and skip show the same frame for the same second.
import { computed } from 'vue'
import { spread, spread_reaches, spread_role_dot } from '../wasm/webcore.js'
import { fill } from '../content.js'
import { treeLayout } from '../lib/film.js'
import { nextRun } from '../lib/runs.js'
import { dotStates, reachShare, runLabel } from '../lib/spread.js'
import { buildGraph } from '../composables/useSpread.js'
import { roundAt, runOffset, runWindow } from '../composables/useFilm.js'
import NetworkView from './NetworkView.vue'

// Captions (by index) during which the voice speaks about a study: the stage shows its cards. Same in both languages (tests/film.rs).
const REALITY = { luck: [4], complex: [5], shape: [3, 4], novelty: [0, 1] }
// Scenes about the shape of a wave draw the who-told-whom tree instead of the network.
const TREES = ['shape']
const NET_SEED = 1
const runSeed = (run) => NET_SEED * 1_000_003 + run // src/film.rs run_seed

const props = defineProps({ scene: Object, offset: Number, duration: Number, caption: Number, ui: Object, texts: Object })

const pct = (x) => new Intl.NumberFormat(props.ui.locale, { style: 'percent', maximumFractionDigits: 0 }).format(x)
const label = (s) => runLabel({ ...s, seed: { role: s.role } }, { kinds: props.texts.structures, roles: props.texts.spread.roles, ui: props.ui })

const reality = computed(() => props.scene.reality.length > 0 && (REALITY[props.scene.id] ?? []).includes(props.caption))
const tree = computed(() => TREES.includes(props.scene.id))

// one run per panel, computed once per scene
const runs = computed(() =>
  (props.scene.panels ?? (props.scene.model ? [props.scene.model] : [])).map((s) => {
    const seed = runSeed(s.run)
    const dot = spread_role_dot(s.kind, NET_SEED, s.role, seed)
    const r = JSON.parse(spread(s.kind, NET_SEED, dot, s.p, s.theta, s.d, seed, s.mode))
    const run = { s, r, last: r.per_round.length - 1, graph: buildGraph(s.kind, nextRun()), round: -1, states: null }
    if (tree.value) run.layout = treeLayout(r.parent, r.seeds[0])
    return run
  }),
)
const span = computed(() => runWindow(props.scene, props.duration, REALITY[props.scene.id] ?? []))
const round = computed(() => {
  const sec = runOffset(props.scene, props.duration, props.offset, REALITY[props.scene.id] ?? [])
  return runs.value.map((run) => roundAt(sec, run.last, span.value))
})
/** Dot states at the panel's round, kept while the round stands so the canvas redraws only on change. */
function states(run, r) {
  if (run.round !== r) [run.round, run.states] = [r, dotStates(run.r.adopted_at, run.r.seeds, r)]
  return run.states
}
const reach = (run, r) => reachShare(run.r.per_round.slice(0, r + 1), run.r.adopted_at.length)

// who-told-whom tree: links and dots reached by the round, as two paths
const TW = 820
const TH = 520
function treePaths(run, r) {
  const { layout, r: res } = run
  const P = (v) => [20 + layout.get(v).x * (TW - 40), 20 + layout.get(v).y * (TH - 40)]
  let links = ''
  let dots = ''
  for (const [v] of layout) {
    if (res.adopted_at[v] < 0 || res.adopted_at[v] > r) continue
    const [x, y] = P(v)
    dots += `M${x - 4} ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`
    if (res.parent[v] >= 0) links += `M${P(res.parent[v]).join(' ')}L${x} ${y}`
  }
  return { links, dots, root: P(res.seeds[0]) }
}

// luck: every run's reach as one dot, stacked in 2.5 % bins, three dots wide
const LW = 1600
const LBASE = 470
const luck = computed(() => {
  const l = props.scene.luck
  if (!l) return null
  const reaches = JSON.parse(spread_reaches(l.kind, NET_SEED, l.role, l.p, 1, l.d, 'dot', l.runs))
  const bins = 40
  const height = new Array(bins).fill(0)
  const dots = reaches.map((x) => {
    const b = Math.min(Math.floor(x * bins), bins - 1)
    const j = height[b]++
    return { x: (b + ((j % 3) + 0.5) / 3) * (LW / bins), y: LBASE - (Math.floor(j / 3) + 0.5) * 13 }
  })
  const mean = reaches.reduce((a, b) => a + b, 0) / reaches.length
  return { l, dots, mean }
})
// dots appear one by one during the first caption; the average from the third caption on
const luckShown = computed(() => Math.min(luck.value.dots.length, Math.floor((luck.value.dots.length * props.offset) / 6)))
</script>

<template>
  <div class="pointer-events-none flex h-full w-full items-stretch gap-10">
    <!-- reality cards -->
    <template v-if="reality">
      <section v-for="c in scene.reality" :key="c.doi" class="flex min-w-0 flex-1 flex-col border-t-4 border-ink pt-12">
        <p v-if="c.figure" class="tnum text-[128px] font-semibold leading-none tracking-[-0.03em]">{{ c.figure }}</p>
        <p class="mt-8 max-w-[36ch] font-medium leading-[1.25] text-ink" :class="c.figure ? 'text-[44px]' : 'text-[52px]'">{{ c.label }}</p>
        <p class="mt-8 text-[26px] text-muted">{{ ui.measured }}: {{ c.source }}</p>
      </section>
    </template>

    <!-- luck: 200 runs as dots -->
    <section v-else-if="luck" class="flex flex-1 flex-col">
      <p class="text-[26px] text-ink2"><span class="caps font-semibold text-ink">{{ fill(ui.runs, { n: luck.l.runs }) }}</span> · {{ label({ ...luck.l, theta: 1 }) }}</p>
      <svg :viewBox="`-40 0 ${LW + 80} 560`" class="mt-4 min-h-0 flex-1" aria-hidden="true">
        <circle v-for="(d, i) in luck.dots.slice(0, luckShown)" :key="i" :cx="d.x" :cy="d.y" r="5.5" fill="var(--color-adopted)" />
        <line x1="0" :x2="LW" :y1="LBASE + 4" :y2="LBASE + 4" stroke="var(--color-ink)" stroke-width="2" />
        <g v-for="v in [0, 0.25, 0.5, 0.75, 1]" :key="v" font-size="24" fill="var(--color-muted)" text-anchor="middle">
          <line :x1="v * LW" :x2="v * LW" :y1="LBASE + 4" :y2="LBASE + 14" stroke="var(--color-ink)" stroke-width="2" />
          <text :x="v * LW" :y="LBASE + 44" class="tnum">{{ pct(v) }}</text>
        </g>
        <text :x="LW" :y="LBASE + 84" font-size="24" fill="var(--color-ink2)" text-anchor="end">{{ texts.spread.reach_label }}</text>
        <g v-if="caption >= 2">
          <line :x1="luck.mean * LW" :x2="luck.mean * LW" y1="40" :y2="LBASE + 4" stroke="var(--color-accent)" stroke-width="3" stroke-dasharray="10 8" />
          <text :x="luck.mean * LW + 14" y="56" font-size="30" font-weight="600" fill="var(--color-accent)" class="tnum">{{ ui.average }} {{ pct(luck.mean) }}</text>
        </g>
      </svg>
    </section>

    <!-- no picture: the narration so far, the current line in ink -->
    <ol v-else-if="!runs.length" class="flex max-w-[1500px] flex-col justify-center gap-8">
      <li v-for="(n, i) in scene.narration.slice(0, caption + 1)" :key="i" class="text-[48px] font-medium leading-[1.25]" :class="i === caption ? 'text-ink' : 'text-faint'">{{ n }}</li>
    </ol>

    <!-- one run per panel -->
    <template v-else>
    <section v-for="(run, i) in runs" :key="`${scene.id}-${i}`" class="flex min-w-0 flex-1 flex-col">
      <p class="text-[22px] leading-snug text-ink2"><span class="caps font-semibold text-ink">{{ ui.oneRun }}</span> · {{ label(run.s) }}</p>
      <p class="tnum mt-1 text-[30px] font-semibold">
        {{ texts.spread.reach_label }} {{ pct(reach(run, round[i])) }}
        <span v-if="tree && run.r.virality != null && round[i] === run.last" class="ml-4 text-[22px] font-normal text-ink2">{{ ui.treeDistance }} {{ run.r.virality.toLocaleString(ui.locale, { maximumFractionDigits: 1 }) }}</span>
      </p>
      <div class="relative mt-3 min-h-0 flex-1 border-t border-hair">
        <svg v-if="tree" :viewBox="`0 0 ${TW} ${TH}`" class="absolute inset-0 h-full w-full" aria-hidden="true">
          <template v-for="p in [treePaths(run, round[i])]" :key="0">
            <path :d="p.links" stroke="var(--color-link)" stroke-width="1.5" fill="none" />
            <path :d="p.dots" fill="var(--color-adopted)" />
            <circle :cx="p.root[0]" :cy="p.root[1]" r="9" fill="var(--color-accent)" stroke="var(--color-ink)" stroke-width="2" />
          </template>
        </svg>
        <NetworkView v-else :graph="run.graph" mark="none" :complete="true" :ui="ui" :label="label(run.s)" :states="states(run, round[i])" />
      </div>
    </section>
    </template>
  </div>
</template>
