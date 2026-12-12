<script setup>
// The closing chapter: Barabási's five laws as short cards, each with what you can do with it.
import { fill, paragraphs, rich } from '../content.js'

const props = defineProps({ laws: Array, model: String, facts: Object, seen: Object, ui: Object })
const emit = defineEmits(['chapter'])
const f = (text) => fill(text, props.facts ?? {})
</script>

<template>
  <ol class="mt-8 flex flex-col">
    <li v-for="(law, i) in laws" :id="`law-${i + 1}`" :key="i" class="grid scroll-mt-4 grid-cols-[2.5rem_1fr] border-t border-hair py-6 first:border-ink">
      <span class="tnum text-h3 font-light" :class="law.here ? 'text-ink' : 'text-muted'" aria-hidden="true">{{ i + 1 }}</span>
      <article>
        <h3 class="text-lead font-semibold leading-snug tracking-tight" :class="law.here ? '' : 'text-ink2'">{{ law.short }}</h3>
        <p class="mt-2 text-body" :class="law.here ? '' : 'text-ink2'">→ {{ law.takeaway }}</p>
        <p v-if="seen[i + 1]" class="mt-3 flex flex-wrap gap-x-4 text-ui font-medium">
          <button
            v-for="c in seen[i + 1]"
            :key="c"
            class="ix inline-flex h-11 items-center underline decoration-hair underline-offset-4 hover:decoration-ink"
            @click="emit('chapter', c)"
          >
            {{ ui.seenIn }} {{ c }} ›
          </button>
        </p>
        <p v-else-if="!law.here" class="mt-3 text-note text-muted">{{ ui.notShown }}</p>
        <details class="group mt-2">
          <summary class="ix flex h-11 cursor-pointer list-none items-center gap-2 text-ui font-medium hover:bg-surface [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" class="w-4 group-open:hidden">▸</span><span aria-hidden="true" class="hidden w-4 group-open:inline">▾</span>{{ ui.more }}
          </summary>
          <div class="flex flex-col gap-3 pb-2 pt-2 text-body">
            <p v-for="(p, j) in paragraphs(law.says)" :key="j" v-html="rich(p)" />
            <div v-if="law.here" class="border-l-2 border-ink pl-4">
              <p class="caps text-note font-semibold">{{ ui.here }}</p>
              <p v-for="(p, j) in paragraphs(f(law.here[model]))" :key="j" class="tnum mt-1" v-html="rich(p)" />
            </div>
            <p class="text-note text-ink2">{{ ui.inBook.replace('{t}', law.title) }}</p>
            <div v-if="law.formula" v-html="rich(law.formula)" />
          </div>
        </details>
        <p class="mt-2 text-note text-muted">{{ ui.source }}: {{ law.source }}</p>
      </article>
    </li>
  </ol>
</template>
