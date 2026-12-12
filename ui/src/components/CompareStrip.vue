<script setup>
// The last result of each rule for this question, so the contrast needs no memory.
defineProps({ rows: Array, ui: Object })
</script>

<template>
  <figure v-if="rows.length" class="mt-6">
    <ul class="flex flex-col gap-3">
      <li v-for="r in rows" :key="r.model">
        <p class="tnum flex items-baseline justify-between gap-4 text-note" :class="r.current ? 'font-semibold text-ink' : 'text-ink2'">
          <span>
            {{ ui.rules[r.model] }}
            <span v-if="r.current" class="ml-1 font-medium text-accent">← {{ ui.now }}</span>
          </span>
          <span>{{ r.text }}</span>
        </p>
        <div v-if="r.value != null" class="relative mt-1 h-1.5 bg-track" aria-hidden="true">
          <div class="absolute inset-y-0 left-0 transition-[width] duration-300 ease-ui" :class="r.current ? 'bg-ink' : 'bg-faint'" :style="{ width: `${Math.min(r.value, 100)}%` }" />
        </div>
      </li>
    </ul>
    <figcaption class="mt-3 text-note text-muted">{{ ui.compareCaption }}</figcaption>
  </figure>
</template>
