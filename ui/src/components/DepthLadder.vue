<script setup>
// Depth adds, never replaces: "Show the chart" (understand), inside it "The maths".
import { computed } from 'vue'
import { fill, paragraphs, rich, siteHref } from '../content.js'
import MetricChart from './MetricChart.vue'

const props = defineProps({ t: Object, model: String, facts: Object, series: Object, ui: Object })
const chart = defineModel('chart', { type: Boolean })
const maths = defineModel('maths', { type: Boolean })
const f = (text) => fill(text, props.facts ?? {})
const link = computed(() => siteHref((props.model === 'fitness' && props.t.maths.fitness_link) || props.t.maths.link))
const row = 'ix -mx-2 flex h-12 items-center gap-2 border-t border-hair px-2 text-left text-ui font-medium hover:bg-surface'
</script>

<template>
  <div class="flex flex-col">
    <button :class="row" :aria-expanded="chart" @click="chart = !chart">
      <span aria-hidden="true" class="w-4">{{ chart ? '▾' : '▸' }}</span>{{ ui.showChart }}
    </button>
    <div v-if="chart" class="flex flex-col gap-4 pb-6 pt-2">
      <MetricChart :series="series" :axes="t.understand.axes" :ui="ui" />
      <p class="tnum font-semibold" v-html="rich(f(t.understand.summary))" />
      <dl class="flex flex-col gap-3 text-note">
        <div><dt class="font-semibold">{{ ui.measures }}</dt><dd class="text-ink2" v-html="rich(t.understand.measures)" /></div>
        <div><dt class="font-semibold">{{ ui.picture }}</dt><dd class="text-ink2" v-html="rich(t.understand.reading)" /></div>
      </dl>
      <p v-for="(p, i) in paragraphs(f(t.understand[model]))" :key="i" class="text-body" v-html="rich(p)" />
      <p class="text-note text-muted">{{ ui.science[model] }}</p>
    </div>
    <template v-if="chart">
      <button :class="row" :aria-expanded="maths" @click="maths = !maths">
        <span aria-hidden="true" class="w-4">{{ maths ? '▾' : '▸' }}</span>{{ ui.maths }}
      </button>
      <div v-if="maths" class="flex flex-col gap-3 pb-6 pt-2 text-body">
        <p v-for="(p, i) in paragraphs(f(t.maths[model]))" :key="i" v-html="rich(p)" />
        <a :href="link" target="_blank" rel="noopener" class="ix self-start font-medium underline decoration-hair underline-offset-4 hover:decoration-ink">{{ ui.report }} ›</a>
      </div>
    </template>
  </div>
</template>
