<script setup>
// One metric's distribution: simulation in blue, theory (if any) in orange. Hover shows values.
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import * as Plot from '@observablehq/plot'

const props = defineProps({ series: Object, axes: Array, ui: Object })
const el = ref(null)

const BLUE = '#257de0'
const ORANGE = '#f47230'
const x = (d) => d[0]
const y = (d) => d[1]

function render() {
  const s = props.series
  if (!el.value || !s) return
  const num = new Intl.NumberFormat(props.ui.locale, { maximumSignificantDigits: 3 }).format
  const sim = s.bars
    ? Plot.barY(s.points, { x, y, fill: BLUE, rx: 2, tip: true })
    : Plot.dot(s.points, { x, y, r: 3, fill: BLUE, tip: true })
  const marks = s.bars ? [Plot.ruleY([0], { stroke: '#a8a29e' }), sim] : [sim]
  if (s.theory.length) marks.push(Plot.line(s.theory, { x, y, stroke: ORANGE, strokeWidth: 2 }))
  const plot = Plot.plot({
    width: el.value.clientWidth,
    height: 240,
    marginLeft: 50,
    style: { fontSize: '12px', background: 'transparent' },
    x: { type: s.log_x ? 'log' : s.bars ? 'band' : 'linear', label: props.axes[0], labelAnchor: 'center', labelArrow: 'none', tickFormat: s.bars ? undefined : num, ticks: s.log_x ? 5 : undefined },
    y: { type: s.log_y ? 'log' : 'linear', label: props.axes[1], grid: true, labelArrow: 'none', tickFormat: num, ticks: s.log_y ? 4 : undefined },
    marks,
  })
  el.value.replaceChildren(plot)
}

watch(() => [props.series, props.axes, props.ui], render)
let resize
onMounted(() => {
  resize = new ResizeObserver(render)
  resize.observe(el.value)
})
onBeforeUnmount(() => resize?.disconnect())
</script>

<template>
  <div>
    <div ref="el" class="w-full" />
    <div v-if="series?.theory.length" class="mt-1 flex gap-4 text-xs text-stone-500">
      <span><span class="mr-1 inline-block h-2 w-2 rounded-full bg-sim" />{{ ui.simulation }}</span>
      <span><span class="mr-1 inline-block h-0.5 w-4 align-middle bg-theory" />{{ ui.theory }}</span>
    </div>
  </div>
</template>
