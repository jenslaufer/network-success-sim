<script setup>
// Explore: pick the rule (3 chips) and the question (6, all visible).
import { MODEL_IDS } from '../content.js'

defineProps({ ui: Object, texts: Object, metrics: Array, model: String, metric: String })
const emit = defineEmits(['model', 'metric'])
const chip = (on) => (on ? 'border-ink bg-ink text-paper' : 'border-hair hover:border-ink hover:bg-surface')
</script>

<template>
  <div class="flex flex-col gap-6">
    <fieldset>
      <legend class="caps text-note font-semibold">{{ ui.rule }}</legend>
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="m in MODEL_IDS"
          :key="m"
          class="ix h-11 border px-3 text-note font-medium lg:px-4 lg:text-ui"
          :class="chip(model === m)"
          :aria-pressed="model === m"
          @click="emit('model', m)"
        >
          {{ ui.rules[m] }}
        </button>
      </div>
    </fieldset>
    <fieldset>
      <legend class="caps text-note font-semibold">{{ ui.question }}</legend>
      <!-- phone and tablet: chips that wrap; desktop: all six as a list -->
      <div class="mt-3 flex flex-wrap gap-2 lg:flex-col lg:gap-0">
        <button
          v-for="id in metrics"
          :key="id"
          class="ix min-h-11 border px-3 py-2 text-left text-note font-medium lg:-mt-px lg:text-ui"
          :class="chip(metric === id)"
          :aria-pressed="metric === id"
          @click="emit('metric', id)"
        >
          {{ texts[id].everyday.question }}
        </button>
      </div>
    </fieldset>
  </div>
</template>
