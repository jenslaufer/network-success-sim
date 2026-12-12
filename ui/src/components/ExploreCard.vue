<script setup>
// Explore: the visitor picks rule and question; the answer below is the same as in the tour.
import ExplorePicker from './ExplorePicker.vue'
import MetricBody from './MetricBody.vue'
import RowLink from './RowLink.vue'

defineProps({ ui: Object, texts: Object, metrics: Array, model: String, metric: String, facts: Object, series: Object, rows: Array })
const chart = defineModel('chart', { type: Boolean })
const maths = defineModel('maths', { type: Boolean })
const emit = defineEmits(['model', 'metric', 'laws'])
</script>

<template>
  <div>
    <ExplorePicker
      :ui="ui"
      :texts="texts.metrics"
      :metrics="metrics"
      :model="model"
      :metric="metric"
      @model="(m) => emit('model', m)"
      @metric="(m) => emit('metric', m)"
    />
    <MetricBody
      v-model:chart="chart"
      v-model:maths="maths"
      :t="texts.metrics[metric]"
      :model="model"
      :facts="facts"
      :series="series"
      :rows="rows"
      :takeaway="texts.metrics[metric].everyday.takeaway[model]"
      :ui="ui"
    >
      <template #links>
        <RowLink @click="emit('laws')">{{ ui.lawsLink }}</RowLink>
      </template>
    </MetricBody>
  </div>
</template>
