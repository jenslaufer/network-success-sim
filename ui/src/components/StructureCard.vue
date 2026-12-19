<script setup>
// Structures: pick one of four kinds; its texts, the table of all four, its two charts.
import { computed } from 'vue'
import MetricChart from './MetricChart.vue'
import RowLink from './RowLink.vue'
import StructureTable from './StructureTable.vue'

const props = defineProps({ ui: Object, kinds: Array, kind: String, facts: Object, charts: Object })
const emit = defineEmits(['kind', 'tour', 'explore', 'spread'])
const k = computed(() => props.kinds.find((x) => x.id === props.kind))
const chip = (on) => (on ? 'border-ink bg-ink text-paper' : 'border-hair hover:border-ink hover:bg-surface')
const sections = computed(() => [
  [props.ui.how, k.value.how],
  [props.ui.numbers, k.value.numbers],
  [props.ui.where, k.value.where],
])
</script>

<template>
  <div>
    <fieldset>
      <legend class="caps text-note font-semibold">{{ ui.kind }}</legend>
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="x in kinds"
          :key="x.id"
          class="ix h-11 border px-3 text-note font-medium lg:px-4 lg:text-ui"
          :class="chip(kind === x.id)"
          :aria-pressed="kind === x.id"
          @click="emit('kind', x.id)"
        >
          {{ x.name }}
        </button>
      </div>
    </fieldset>

    <p class="mt-8 text-note font-medium tracking-label text-muted">{{ k.science }}</p>
    <h2 class="mt-2 text-h3 font-semibold tracking-head lg:text-h2">{{ k.name }}</h2>
    <p class="mt-4 text-lead text-ink2">{{ k.lead }}</p>

    <StructureTable :ui="ui" :kinds="kinds" :facts="facts" :kind="kind" />

    <template v-for="[title, text] in sections" :key="title">
      <h3 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">{{ title }}</h3>
      <p class="mt-3 text-body">{{ text }}</p>
    </template>

    <template v-if="charts">
      <h3 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">{{ ui.degreeChart }}</h3>
      <MetricChart class="mt-3" :series="charts.degree" :axes="ui.degreeAxes" :ui="ui" />
      <h3 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">{{ ui.clusteringChart }}</h3>
      <MetricChart class="mt-3" :series="charts.clustering" :axes="ui.clusteringAxes" :ui="ui" />
      <p class="mt-2 text-note text-muted">{{ ui.chartNote }}</p>
    </template>

    <aside class="mt-8 border-t-2 border-ink pt-4">
      <p class="caps text-note font-semibold">{{ ui.forYou }}</p>
      <p class="mt-2 text-takeaway font-medium tracking-tight">{{ k.takeaway }}</p>
    </aside>
    <nav class="mt-8 flex flex-col border-b border-hair">
      <RowLink @click="emit('spread')">{{ ui.spreadLink }}</RowLink>
      <RowLink @click="emit('tour')">{{ ui.tour }}</RowLink>
      <RowLink @click="emit('explore')">{{ ui.exploreOwn }}</RowLink>
    </nav>
    <p class="mt-6 text-note text-muted">{{ ui.source }}: {{ k.source }}</p>
  </div>
</template>
