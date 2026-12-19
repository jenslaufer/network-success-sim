<script setup>
// Share of dots reached per round. Each run is one line: the current one solid ink, earlier ones
// faint. The legend names every run by its settings; the button clears all runs.
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import * as Plot from '@observablehq/plot'
import { reachCurve } from '../lib/spread.js'

// runs: newest first, [{kind, p, theta, d, seed, curve}] with curve = adopters so far per round;
// n: dots in the network; labelOf: a run's legend line
const props = defineProps({ runs: Array, n: Number, ui: Object, title: String, labelOf: Function, live: Number }) // live: reach of the run on screen, 0..1
const emit = defineEmits(['reset'])
const el = ref(null)

const css = getComputedStyle(document.documentElement)
const INK = css.getPropertyValue('--color-ink').trim()
const FAINT = css.getPropertyValue('--color-faint').trim()
const HAIR = css.getPropertyValue('--color-hair').trim()

function render() {
  if (!el.value) return
  if (!props.runs?.length || !props.n) return el.value.replaceChildren()
  const num = new Intl.NumberFormat(props.ui.locale, { maximumSignificantDigits: 3 }).format
  const marks = [...props.runs]
    .reverse() // the current run is drawn last, on top
    .map((r, i, all) => {
      const cur = i === all.length - 1
      return Plot.line(reachCurve(r.curve, props.n), { x: 'round', y: 'share', stroke: cur ? INK : FAINT, strokeWidth: cur ? 2 : 1.25, strokeOpacity: cur ? 1 : 0.6 })
    })
  const plot = Plot.plot({
    width: el.value.clientWidth,
    height: 220,
    marginLeft: 44,
    marginBottom: 40,
    style: { fontSize: '12px', fontFamily: 'inherit', background: 'transparent' },
    x: { label: props.ui.reachAxes[0], labelAnchor: 'right', labelArrow: 'none', labelOffset: 34, tickFormat: num, ticks: 6 },
    y: { label: props.ui.reachAxes[1], domain: [0, 100], grid: true, labelArrow: 'none', tickFormat: num },
    marks: [Plot.ruleY([0], { stroke: HAIR }), ...marks],
  })
  el.value.replaceChildren(plot)
}

watch(() => [props.runs, props.n, props.ui], render)
let resize
onMounted(() => {
  resize = new ResizeObserver(render)
  resize.observe(el.value)
  render()
})
onBeforeUnmount(() => resize?.disconnect())
</script>

<template>
  <figure>
    <figcaption class="flex items-baseline justify-between gap-4">
      <span class="caps text-note font-semibold">{{ title }}<span v-if="live != null" class="tnum ml-2 text-ink">{{ new Intl.NumberFormat(ui.locale, { style: 'percent', maximumFractionDigits: 0 }).format(live) }}</span></span>
      <button v-if="runs?.length" class="ix h-11 px-2 text-note font-medium underline decoration-hair underline-offset-4 hover:decoration-ink" @click="emit('reset')">
        {{ ui.resetRuns }}
      </button>
    </figcaption>
    <div ref="el" class="tnum w-full text-ink2" />
    <ul class="mt-1 flex flex-col gap-1 text-note text-muted">
      <li v-for="(r, i) in runs" :key="i" class="flex items-center gap-2">
        <span class="inline-block w-4 shrink-0 border-t-2" :class="i === 0 ? 'border-ink' : 'border-faint opacity-60'" />
        <span :class="i === 0 ? 'text-ink' : ''">{{ labelOf(r) }}</span>
      </li>
    </ul>
  </figure>
</template>
