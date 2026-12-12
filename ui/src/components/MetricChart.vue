<script setup>
// One metric's distribution: this run as blue dots or bars, theory as a dashed ink line.
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import * as Plot from '@observablehq/plot'

const props = defineProps({ series: Object, axes: Array, ui: Object })
const el = ref(null)

const css = getComputedStyle(document.documentElement)
const NODE = css.getPropertyValue('--color-node').trim()
const INK = css.getPropertyValue('--color-ink2').trim()
const HAIR = css.getPropertyValue('--color-hair').trim()
const x = (d) => d[0]
const y = (d) => d[1]

function render() {
  const s = props.series
  if (!el.value || !s) return
  const num = new Intl.NumberFormat(props.ui.locale, { maximumSignificantDigits: 3 }).format
  const sim = s.bars ? Plot.barY(s.points, { x, y, fill: NODE, tip: true }) : Plot.dot(s.points, { x, y, r: 3, fill: NODE, tip: true })
  const marks = s.bars ? [Plot.ruleY([0], { stroke: HAIR }), sim] : [sim]
  if (s.theory.length) marks.push(Plot.line(s.theory, { x, y, stroke: INK, strokeWidth: 1.5, strokeDasharray: '4 3' }))
  const plot = Plot.plot({
    width: el.value.clientWidth,
    height: 240,
    marginLeft: 52,
    marginBottom: 44,
    style: { fontSize: '12px', fontFamily: 'inherit', background: 'transparent' },
    x: {
      type: s.log_x ? 'log' : s.bars ? 'band' : 'linear',
      label: props.axes[0],
      labelAnchor: 'right',
      labelOffset: 40,
      labelArrow: 'none',
      tickFormat: s.bars ? undefined : num,
      ticks: s.log_x ? 5 : undefined,
    },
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
  <figure>
    <div ref="el" class="tnum w-full text-ink2" />
    <figcaption class="mt-1 flex gap-6 text-note text-muted">
      <span class="flex items-center gap-2"><span class="inline-block h-2 w-2 rounded-full bg-node" />{{ ui.simulation }}</span>
      <span v-if="series?.theory.length" class="flex items-center gap-2"><span class="inline-block w-4 border-t-2 border-dashed border-ink2" />{{ ui.theory }}</span>
    </figcaption>
  </figure>
</template>
