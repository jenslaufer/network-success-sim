<script setup>
// One metric, explained at three depths. Everyday asks a plain question, the others name the metric.
import { computed } from 'vue'
import { LEVEL_IDS, fill, paragraphs, rich } from '../content.js'
import MetricChart from './MetricChart.vue'

const props = defineProps({
  texts: Object,
  metrics: Array,
  model: String,
  facts: Object,
  series: Object,
  ui: Object,
})
const level = defineModel('level')
const metric = defineModel('metric')

const t = computed(() => props.texts[metric.value])
const f = (text) => fill(text, props.facts ?? {})
const own = (perModel) => f(perModel[props.model])
const name = (id) => (level.value === 'everyday' ? props.texts[id].everyday.question : props.texts[id].understand.label)
const bar = computed(() => {
  const key = t.value.everyday.bar
  const v = key && parseFloat((props.facts?.[key] ?? '').replace(',', '.'))
  return Number.isFinite(v) ? v : null
})
const link = computed(() => (props.model === 'fitness' && t.value.maths.fitness_link) || t.value.maths.link)
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex rounded-lg bg-stone-200 p-1 text-sm">
      <button
        v-for="l in LEVEL_IDS"
        :key="l"
        class="flex-1 rounded-md px-3 py-1.5 transition"
        :class="level === l ? 'bg-white font-semibold shadow-sm' : 'text-stone-600 hover:text-stone-900'"
        @click="level = l"
      >
        {{ ui.levels[l] }}
      </button>
    </div>

    <select v-model="metric" class="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
      <option v-for="id in metrics" :key="id" :value="id">{{ name(id) }}</option>
    </select>

    <template v-if="level === 'everyday'">
      <p class="text-xl font-semibold leading-snug text-balance" v-html="rich(f(t.everyday.headline))" />
      <div v-if="bar !== null" class="h-3 overflow-hidden rounded-full bg-stone-200">
        <div class="h-full rounded-full bg-sim transition-all duration-500" :style="{ width: `${bar}%` }" />
      </div>
      <p v-for="(p, i) in paragraphs(own(t.everyday))" :key="i" class="leading-relaxed text-stone-700" v-html="rich(p)" />
    </template>

    <template v-else-if="level === 'understand'">
      <MetricChart :series="series" :axes="t.understand.axes" :ui="ui" />
      <p class="font-semibold" v-html="rich(f(t.understand.summary))" />
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt class="text-stone-500">{{ ui.measures }}</dt>
        <dd v-html="rich(t.understand.measures)" />
        <dt class="text-stone-500">{{ ui.picture }}</dt>
        <dd v-html="rich(t.understand.reading)" />
      </dl>
      <p class="leading-relaxed text-stone-700" v-html="rich(own(t.understand))" />
    </template>

    <template v-else>
      <MetricChart :series="series" :axes="t.understand.axes" :ui="ui" />
      <div class="flex flex-col gap-3 rounded-lg bg-white px-4 py-3 text-sm leading-relaxed text-stone-800 ring-1 ring-stone-200">
        <p v-for="(p, i) in paragraphs(own(t.maths))" :key="i" v-html="rich(p)" />
      </div>
      <a :href="link" target="_blank" rel="noopener" class="text-sm font-medium text-sim hover:underline">
        {{ ui.report }}
      </a>
    </template>
  </div>
</template>
