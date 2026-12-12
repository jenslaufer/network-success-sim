<script setup>
// One question's everyday answer: live number, compare strip, what you see, where in life,
// what it means for you; then links, the depth ladder and the source.
import { computed } from 'vue'
import { fill, paragraphs, rich } from '../content.js'
import { heroOf, parseNumber } from '../lib/compare.js'
import StatBlock from './StatBlock.vue'
import CompareStrip from './CompareStrip.vue'
import DepthLadder from './DepthLadder.vue'

const props = defineProps({
  t: Object,
  model: String,
  facts: Object,
  series: Object,
  rows: Array,
  takeaway: String,
  source: String,
  ui: Object,
})
const chart = defineModel('chart', { type: Boolean })
const maths = defineModel('maths', { type: Boolean })

const e = computed(() => props.t.everyday)
const facts = computed(() => props.facts ?? {})
const hero = computed(() => heroOf(e.value.compare, facts.value))
const bar = computed(() => (e.value.bar ? parseNumber(facts.value[e.value.bar]) : null))
</script>

<template>
  <div>
    <StatBlock :hero="hero" :headline="fill(e.headline, facts)" :bar="bar" :even-share="e.bar === 'top5' ? ui.evenShare : ''" />
    <CompareStrip :rows="rows" :ui="ui" />

    <p v-for="(p, i) in paragraphs(fill(e[model], facts))" :key="i" class="tnum text-body" :class="i ? 'mt-4' : 'mt-8'" v-html="rich(p)" />

    <aside class="mt-8 border-t-2 border-ink pt-4">
      <p class="caps text-note font-semibold">{{ ui.forYou }}</p>
      <p class="mt-2 text-takeaway font-medium tracking-tight">{{ takeaway }}</p>
    </aside>

    <nav class="mt-8 flex flex-col border-b border-hair">
      <slot name="links" />
      <DepthLadder v-model:chart="chart" v-model:maths="maths" :t="t" :model="model" :facts="facts" :series="series" :ui="ui" />
    </nav>

    <p v-if="source" class="mt-6 text-note text-muted">{{ ui.source }}: {{ source }}</p>
  </div>
</template>
