<script setup>
// One tour chapter: number, title, where to look; then its question's answer, or the five laws.
import MetricBody from './MetricBody.vue'
import LawCards from './LawCards.vue'
import RowLink from './RowLink.vue'

defineProps({
  ui: Object,
  texts: Object,
  chapter: Object,
  n: Number,
  total: Number,
  model: String,
  facts: Object,
  series: Object,
  rows: Array,
  seen: Object,
})
const chart = defineModel('chart', { type: Boolean })
const maths = defineModel('maths', { type: Boolean })
const emit = defineEmits(['law', 'chapter', 'explore'])
</script>

<template>
  <div>
    <p class="tnum text-note font-medium tracking-label text-muted">{{ n }} / {{ total }}</p>
    <h2 class="mt-2 text-h3 font-semibold tracking-head lg:text-h2">{{ chapter.title }}</h2>
    <p class="mt-4 text-lead text-ink2">{{ chapter.lead }}</p>

    <MetricBody
      v-if="chapter.metric"
      v-model:chart="chart"
      v-model:maths="maths"
      :t="texts.metrics[chapter.metric]"
      :model="model"
      :facts="facts"
      :series="series"
      :rows="rows"
      :takeaway="chapter.takeaway"
      :source="chapter.source"
      :ui="ui"
    >
      <template #links>
        <RowLink v-for="l in chapter.laws" :key="l" @click="emit('law', l)">{{ ui.lawLink.replace('{n}', l) }}</RowLink>
      </template>
    </MetricBody>

    <template v-else>
      <LawCards :laws="texts.laws" :model="model" :facts="facts" :seen="seen" :ui="ui" @chapter="(c) => emit('chapter', c)" />
      <aside class="mt-2 border-t-2 border-ink pt-4">
        <p class="caps text-note font-semibold">{{ ui.forYou }}</p>
        <p class="mt-2 text-takeaway font-medium tracking-tight">{{ chapter.takeaway }}</p>
      </aside>
      <nav class="mt-8 flex flex-col border-b border-hair">
        <RowLink @click="emit('explore')">{{ ui.exploreOwn }}</RowLink>
        <RowLink :href="ui.reportsHref">{{ ui.reports }}</RowLink>
      </nav>
      <p class="mt-6 text-note text-muted">{{ ui.source }}: {{ chapter.source }}</p>
    </template>
  </div>
</template>
