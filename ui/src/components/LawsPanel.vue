<script setup>
// Barabási's five laws of success: what each says, and what the chosen model shows of it, live.
import { fill, paragraphs, rich } from '../content.js'

const props = defineProps({
  laws: Array,
  model: String,
  facts: Object,
  ui: Object,
})
const f = (text) => fill(text, props.facts ?? {})
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm leading-relaxed text-stone-600">{{ ui.lawsIntro }}</p>
    <article
      v-for="(law, i) in laws"
      :key="i"
      class="flex flex-col gap-2 rounded-lg bg-white px-4 py-3 ring-1 ring-stone-200"
    >
      <h2 class="flex gap-3 font-semibold leading-snug">
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-node-dark text-xs text-white">{{ i + 1 }}</span>
        <span>{{ law.title }}</span>
      </h2>
      <p v-for="(p, j) in paragraphs(law.says)" :key="j" class="text-sm leading-relaxed text-stone-700" v-html="rich(p)" />
      <div v-if="law.formula" class="text-sm" v-html="rich(law.formula)" />
      <div v-if="law.here" class="rounded-md border-l-4 border-sim bg-sky-50 px-3 py-2 text-sm leading-relaxed">
        <div class="mb-0.5 text-xs font-semibold uppercase tracking-wide text-sim">{{ ui.here }}</div>
        <p v-for="(p, j) in paragraphs(f(law.here[model]))" :key="j" v-html="rich(p)" />
      </div>
      <p v-else class="rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-500">{{ ui.pending }}</p>
    </article>
  </div>
</template>
