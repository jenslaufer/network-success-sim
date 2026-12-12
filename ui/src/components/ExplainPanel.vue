<script setup>
// One metric, explained at three depths. Everyday asks a plain question, the others name the metric.
import { computed } from 'vue'
import { LEVELS, fill, paragraphs } from '../content.js'
import MetricChart from './MetricChart.vue'

const props = defineProps({
  texts: Object,
  metrics: Array,
  model: String,
  facts: Object,
  series: Object,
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
// the app lives in web/v2/, the reports in web/reports/
const link = computed(() => '../' + ((props.model === 'fitness' && t.value.maths.fitness_link) || t.value.maths.link))
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex rounded-lg bg-stone-200 p-1 text-sm">
      <button
        v-for="l in LEVELS"
        :key="l.id"
        class="flex-1 rounded-md px-3 py-1.5 transition"
        :class="level === l.id ? 'bg-white font-semibold shadow-sm' : 'text-stone-600 hover:text-stone-900'"
        @click="level = l.id"
      >
        {{ l.label }}
      </button>
    </div>

    <select v-model="metric" class="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
      <option v-for="id in metrics" :key="id" :value="id">{{ name(id) }}</option>
    </select>

    <template v-if="level === 'everyday'">
      <p class="text-xl font-semibold leading-snug text-balance">{{ f(t.everyday.headline) }}</p>
      <div v-if="bar !== null" class="h-3 overflow-hidden rounded-full bg-stone-200">
        <div class="h-full rounded-full bg-sim transition-all duration-500" :style="{ width: `${bar}%` }" />
      </div>
      <p v-for="(p, i) in paragraphs(own(t.everyday))" :key="i" class="leading-relaxed text-stone-700">{{ p }}</p>
    </template>

    <template v-else-if="level === 'understand'">
      <MetricChart :series="series" />
      <p class="font-semibold">{{ f(t.understand.summary) }}</p>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt class="text-stone-500">Misst</dt>
        <dd>{{ t.understand.measures }}</dd>
        <dt class="text-stone-500">Bild</dt>
        <dd>{{ t.understand.reading }}</dd>
      </dl>
      <p class="leading-relaxed text-stone-700">{{ own(t.understand) }}</p>
    </template>

    <template v-else>
      <MetricChart :series="series" />
      <div class="flex flex-col gap-3 rounded-lg bg-white px-4 py-3 text-sm leading-relaxed text-stone-800 ring-1 ring-stone-200">
        <p v-for="(p, i) in paragraphs(own(t.maths))" :key="i" class="whitespace-pre-line">{{ p }}</p>
      </div>
      <a :href="link" target="_blank" rel="noopener" class="text-sm font-medium text-sim hover:underline">
        Herleitung und große Läufe im Report →
      </a>
    </template>
  </div>
</template>
